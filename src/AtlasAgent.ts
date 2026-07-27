import { YieldSolver } from "./YieldSolver";
import { Keeper } from "./Keeper";
import * as dotenv from "dotenv";

dotenv.config();

export class AtlasAgent {
  private keeper: Keeper;

  constructor() {
    const apiKey = process.env.CIRCLE_API_KEY;
    const entitySecret = process.env.CIRCLE_ENTITY_SECRET;
    const walletId = process.env.ATLAS_WALLET_ID;

    if (!apiKey || !entitySecret || !walletId) {
      throw new Error("Missing Circle credentials or Wallet ID in environment variables.");
    }

    this.keeper = new Keeper(apiKey, entitySecret, walletId);
  }

  async runEvaluationLoop(depositAmountUsdc: number = 10) {
    console.log(`[AtlasAgent] Starting evaluation loop for ${depositAmountUsdc} USDC...`);
    
    // 1. Find Best Yield
    const bestYield = await YieldSolver.findBestYield();
    
    if (!bestYield || bestYield.apy === 0) {
      console.log("[AtlasAgent] No profitable yield opportunities found right now.");
      return;
    }

    console.log(`[AtlasAgent] Best opportunity found: ${bestYield.protocol} on ${bestYield.chainName} at ${bestYield.apy.toFixed(2)}% APY`);
    
    const amountInUnits = (depositAmountUsdc * 1e6).toString(); // Assuming 6 decimals for USDC
    
    // 2. Execute Transactions
    console.log(`[AtlasAgent] Initiating execution via Circle Developer-Controlled Wallet...`);
    
    const approved = await this.keeper.approveToken(bestYield.usdcAddress, bestYield.poolAddress, amountInUnits);
    if (!approved) {
      console.error("[AtlasAgent] Approval failed. Aborting.");
      return;
    }

    if (bestYield.protocol === "Aave V3") {
      await this.keeper.supplyAave(bestYield.poolAddress, bestYield.usdcAddress, amountInUnits);
    } else if (bestYield.protocol === "Morpho Vault") {
      await this.keeper.depositMorpho(bestYield.poolAddress, amountInUnits);
    }

    console.log(`[AtlasAgent] Evaluation and execution complete.`);
  }
}
