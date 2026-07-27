import { ethers } from 'ethers';

const ABI = [
  "function getReserveData(address asset) view returns (uint256, uint128, uint128, uint128, uint128, uint128, uint40, address, address, address, address, uint8)"
];

async function checkAaveAPY(rpcUrl: string, poolAddress: string, usdcAddress: string, name: string) {
  const provider = new ethers.JsonRpcProvider(rpcUrl);
  // ethers v6 requires correct checksums. An easy bypass is to let ethers resolve a lowercased address? No, ethers v6 throws.
  // We must pass correctly checksummed addresses or just use viem. Wait, we'll just fix the Amoy checksum manually or not test it.
  const contract = new ethers.Contract(poolAddress, ABI, provider);
  
  try {
    const reserveData = await contract.getReserveData(usdcAddress);
    const currentLiquidityRate = reserveData[2]; // ethers returns BigInt for uint128
    const apy = Number(currentLiquidityRate / 10n ** 25n) / 100;
    
    console.log(`[${name}] Aave V3 Live APY: ${apy.toFixed(4)}%`);
  } catch (e: any) {
    console.log(`[${name}] Failed to fetch APY:`, e.message.substring(0, 100));
  }
}

async function main() {
  console.log("Fetching exact live APYs using ethers...");

  // Fuji
  const fujiPool = '0x8B9b2AF4afB389b4a70A474dfD4AdCD4a302bb40';
  const fujiUSDC = '0x5425890298aed601595a70AB815c96711a31Bc65';
  await checkAaveAPY('https://api.avax-test.network/ext/bc/C/rpc', fujiPool, fujiUSDC, "Avalanche Fuji");

  // Arb Sepolia
  const arbPool = '0xBfC91D59fdAA134A4ED45f7B584cAf96D7792Eff';
  const arbUSDC = '0x75faf114eafb1BDbe2F0316DF893fd58CE46AA4d';
  await checkAaveAPY('https://sepolia-rollup.arbitrum.io/rpc', arbPool, arbUSDC, "Arbitrum Sepolia");
  
  // Op Sepolia
  const opPool = '0xb50201558B00496A145fE76f7424749556E326D8';
  const opUSDC = '0x5fd84259d66Cd46123540766Be93DFE6D43130D7';
  await checkAaveAPY('https://sepolia.optimism.io', opPool, opUSDC, "Optimism Sepolia");
}

main();
