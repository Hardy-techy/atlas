import { ethers } from 'ethers';
// @ts-ignore
import * as AaveAddressBook from '@bgd-labs/aave-address-book';

const ABI = [
  "function getReserveData(address asset) view returns (uint256, uint128, uint128, uint128, uint128, uint128, uint40, address, address, address, address, uint8)"
];

const RPCS: Record<string, string> = {
  'AaveV3OptimismSepolia': 'https://sepolia.optimism.io',
  'AaveV3ArbitrumSepolia': 'https://sepolia-rollup.arbitrum.io/rpc',
  'AaveV3BaseSepolia': 'https://sepolia.base.org',
  'AaveV3ScrollSepolia': 'https://sepolia-rpc.scroll.io',
  'AaveV3Fuji': 'https://api.avax-test.network/ext/bc/C/rpc'
};

async function checkAaveAPY(networkName: string, rpcUrl: string, poolAddress: string, usdcAddress: string) {
  const provider = new ethers.JsonRpcProvider(rpcUrl);
  const contract = new ethers.Contract(poolAddress, ABI, provider);
  try {
    const reserveData = await contract.getReserveData(usdcAddress);
    const currentLiquidityRate = reserveData[2]; 
    const RAY = 10n ** 27n;
    
    // Convert currentLiquidityRate to a precise APR decimal
    const apr = Number(currentLiquidityRate * 100000000n / RAY) / 100000000;
    
    // Aave APY formula
    const apy = (Math.pow(1 + (apr / 31536000), 31536000) - 1) * 100;
    
    console.log(`✅ [${networkName}] APY: ${apy.toFixed(4)}%`);
  } catch (e: any) {
    console.log(`❌ [${networkName}] Failed: ${e.message.split('\n')[0]}`);
  }
}

async function main() {
  console.log("Scanning Aave V3 Testnets for USDC Yield with CORRECT math...");
  const keys = Object.keys(AaveAddressBook).filter(k => RPCS[k]);

  for (const key of keys) {
    const book = (AaveAddressBook as any)[key];
    const rpc = RPCS[key];
    if (book && book.POOL && book.ASSETS && book.ASSETS.USDC) {
      await checkAaveAPY(key, rpc, book.POOL, book.ASSETS.USDC.UNDERLYING);
    }
  }
}

main();
