import { ethers } from 'ethers';
// @ts-ignore
import * as AaveAddressBook from '@bgd-labs/aave-address-book';
import { formatReserves, formatUserSummary } from '@aave/math-utils';
import dayjs from 'dayjs';

const ABI = [
  "function getReserveData(address asset) view returns (uint256, uint128, uint128, uint128, uint128, uint128, uint40, address, address, address, address, uint8)"
];

async function checkAaveAPY(rpcUrl: string, poolAddress: string, usdcAddress: string, name: string) {
  const provider = new ethers.JsonRpcProvider(rpcUrl);
  const contract = new ethers.Contract(poolAddress, ABI, provider);
  try {
    const reserveData = await contract.getReserveData(usdcAddress);
    const currentLiquidityRate = reserveData[2]; 
    const RAY = 10n ** 27n;
    const SECONDS_PER_YEAR = 31536000n;
    
    // APR = currentLiquidityRate / RAY
    const apr = Number(currentLiquidityRate * 100000000n / RAY) / 100000000;
    
    // APY formula for Aave
    const apy = (Math.pow(1 + (apr / 31536000), 31536000) - 1) * 100;
    
    console.log(`[${name}] Aave V3 APY: ${apy.toFixed(4)}% (APR: ${(apr*100).toFixed(4)}%)`);
  } catch (e: any) {
    console.log(`[${name}] Failed: ${e.message.split('\n')[0]}`);
  }
}

async function main() {
  console.log("Checking Arbitrum APYs (Mainnet vs Testnet)...");
  
  // Arb Sepolia (Testnet)
  const arbSepoliaPool = AaveAddressBook.AaveV3ArbitrumSepolia.POOL;
  const arbSepoliaUSDC = AaveAddressBook.AaveV3ArbitrumSepolia.ASSETS.USDC.UNDERLYING;
  await checkAaveAPY('https://sepolia-rollup.arbitrum.io/rpc', arbSepoliaPool, arbSepoliaUSDC, "Arbitrum Sepolia (Testnet)");

  // Arb Mainnet
  const arbPool = AaveAddressBook.AaveV3Arbitrum.POOL;
  const arbUSDC = AaveAddressBook.AaveV3Arbitrum.ASSETS.USDC.UNDERLYING;
  await checkAaveAPY('https://arb1.arbitrum.io/rpc', arbPool, arbUSDC, "Arbitrum (MAINNET)");
}

main();
