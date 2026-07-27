import { createPublicClient, http, parseAbiItem, encodeAbiParameters, keccak256 } from 'viem';
import { arbitrumSepolia, baseSepolia, optimismSepolia } from 'viem/chains';

const AAVE_POOL_ADDRESSES: Record<number, string> = {
  84532: "0x8bAB6d1b75f19e9eD9fCe8b9BD338844fF79aE27",
  421614: "0xBfC91D59fdAA134A4ED45f7B584cAf96D7792Eff",
  11155420: "0xb50201558B00496A145fE76f7424749556E326D8",
};

const AAVE_TESTNET_USDC: Record<number, string> = {
  84532: "0xba50Cd2A20f6DA35D788639E581bca8d0B5d4D5f",
  421614: "0x75faf114eafb1BDbe2F0316DF893fd58CE46AA4d",
  11155420: "0x5fd84259d66Cd46123540766Be93DFE6D43130D7"
};

export interface YieldOpportunity {
  protocol: "Aave V3" | "Morpho Vault";
  chainId: number;
  chainName: string;
  apy: number;
  poolAddress: string;
  usdcAddress: string;
}

export class YieldSolver {
  
  static async fetchAaveAPY(chainId: number): Promise<number> {
    const poolAddress = AAVE_POOL_ADDRESSES[chainId];
    const usdcAddress = AAVE_TESTNET_USDC[chainId];
    if (!poolAddress || !usdcAddress) return 0;

    let chain = arbitrumSepolia;
    if (chainId === 84532) chain = baseSepolia;
    if (chainId === 11155420) chain = optimismSepolia;

    const client = createPublicClient({ chain, transport: http() });

    try {
      const reserveData = await client.readContract({
        address: poolAddress as `0x${string}`,
        abi: [parseAbiItem('function getReserveData(address asset) view returns (((uint256), uint128, uint128, uint128, uint128, uint128, uint40, address, address, address, address, uint8))')],
        functionName: 'getReserveData',
        args: [usdcAddress as `0x${string}`]
      });

      const currentLiquidityRate = (reserveData as any)[2] as bigint;
      const RAY = 10n ** 27n;
      // Calculate APR avoiding lossy BigInt division
      const apr = Number(currentLiquidityRate * 100000000n / RAY) / 100000000;
      // Convert to APY
      const apy = (Math.pow(1 + (apr / 31536000), 31536000) - 1) * 100;
      return apy;
    } catch (e) {
      console.error(`Failed to fetch Aave APY on chain ${chainId}`, e);
      return 0;
    }
  }

  static async fetchMorphoAPY(): Promise<number> {
    const rpcClient = createPublicClient({ chain: baseSepolia, transport: http() });
    const morpho = '0xBBBBBbbBBb9cC5e90e3b3Af64bdAF62C37EEFFCb';
    const vaultAddress = '0x5c5b62bfae8434ecea66f5a8c6b4ae27a75c6a94';
    
    try {
      const oracleAddress = await rpcClient.readContract({
        address: vaultAddress as `0x${string}`,
        abi: [parseAbiItem('function mockOracle() view returns (address)')],
        functionName: 'mockOracle'
      });

      const marketParams = {
        loanToken: '0x036CbD53842c5426634e7929541eC2318f3dCF7e',
        collateralToken: '0x4200000000000000000000000000000000000006',
        oracle: oracleAddress,
        irm: '0x46415998764C29aB2a25CbeA6254146D50D22687',
        lltv: BigInt("860000000000000000")
      };

      const id = keccak256(encodeAbiParameters(
        [{ type: 'address' }, { type: 'address' }, { type: 'address' }, { type: 'address' }, { type: 'uint256' }],
        [marketParams.loanToken, marketParams.collateralToken, marketParams.oracle, marketParams.irm, marketParams.lltv]
      ));

      const marketInfo = await rpcClient.readContract({
        address: morpho,
        abi: [parseAbiItem('function market(bytes32) view returns (uint128 totalSupplyAssets, uint128 totalSupplyShares, uint128 totalBorrowAssets, uint128 totalBorrowShares, uint128 lastUpdate, uint128 fee)')],
        functionName: 'market',
        args: [id]
      }) as any;

      const irm = '0x46415998764C29aB2a25CbeA6254146D50D22687';
      const borrowRate = await rpcClient.readContract({
        address: irm,
        abi: [parseAbiItem('function borrowRateView((address loanToken, address collateralToken, address oracle, address irm, uint256 lltv), (uint128 totalSupplyAssets, uint128 totalSupplyShares, uint128 totalBorrowAssets, uint128 totalBorrowShares, uint128 lastUpdate, uint128 fee)) view returns (uint256)')],
        functionName: 'borrowRateView',
        args: [marketParams, {
          totalSupplyAssets: marketInfo[0],
          totalSupplyShares: marketInfo[1],
          totalBorrowAssets: marketInfo[2],
          totalBorrowShares: marketInfo[3],
          lastUpdate: marketInfo[4],
          fee: marketInfo[5]
        }]
      });

      const apy = ((Number(borrowRate) * 31536000) / 1e18) * 100;
      return apy;
    } catch (e) {
      console.error("Failed to fetch Morpho APY", e);
      return 0;
    }
  }

  static async findBestYield(): Promise<YieldOpportunity | null> {
    console.log("Scanning live APYs across testnets...");
    const arbApy = await this.fetchAaveAPY(421614);
    const opApy = await this.fetchAaveAPY(11155420);
    const morphoApy = await this.fetchMorphoAPY();

    const opps: YieldOpportunity[] = [
      { protocol: "Aave V3", chainId: 421614, chainName: "Arbitrum Sepolia", apy: arbApy, poolAddress: AAVE_POOL_ADDRESSES[421614], usdcAddress: AAVE_TESTNET_USDC[421614] },
      { protocol: "Aave V3", chainId: 11155420, chainName: "Optimism Sepolia", apy: opApy, poolAddress: AAVE_POOL_ADDRESSES[11155420], usdcAddress: AAVE_TESTNET_USDC[11155420] },
      { protocol: "Morpho Vault", chainId: 84532, chainName: "Base Sepolia", apy: morphoApy, poolAddress: '0x5c5b62bfae8434ecea66f5a8c6b4ae27a75c6a94', usdcAddress: '0x036CbD53842c5426634e7929541eC2318f3dCF7e' }
    ];

    opps.sort((a, b) => b.apy - a.apy);
    console.log("Yield Options:");
    opps.forEach(o => console.log(`- ${o.protocol} on ${o.chainName}: ${o.apy.toFixed(2)}% APY`));
    
    return opps[0] || null;
  }
}
