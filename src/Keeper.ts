import { initiateDeveloperControlledWalletsClient } from '@circle-fin/developer-controlled-wallets';

export class Keeper {
  private client: any;
  private walletId: string;

  constructor(apiKey: string, entitySecret: string, walletId: string) {
    this.client = initiateDeveloperControlledWalletsClient({
      apiKey,
      entitySecret,
    });
    this.walletId = walletId;
  }

  async approveToken(usdcAddress: string, poolAddress: string, amountInUnits: string) {
    console.log(`[Keeper] Approving ${amountInUnits} USDC (${usdcAddress}) for pool ${poolAddress}...`);
    try {
      const response = await this.client.createContractExecutionTransaction({
        walletId: this.walletId,
        contractAddress: usdcAddress,
        abiFunctionSignature: "approve(address,uint256)",
        abiParameters: [poolAddress, amountInUnits],
        fee: { type: "level", config: { feeLevel: "MEDIUM" } },
      });

      const txId = response.data?.id;
      if (!txId) throw new Error("Approval failed, no txId returned.");
      console.log(`[Keeper] Approve Tx initiated: ${txId}`);
      await this.waitForConfirmation(txId);
      console.log(`[Keeper] Approval confirmed!`);
      return true;
    } catch (e) {
      console.error("[Keeper] Error approving token", e);
      return false;
    }
  }

  async supplyAave(poolAddress: string, usdcAddress: string, amountInUnits: string) {
    console.log(`[Keeper] Supplying ${amountInUnits} USDC to Aave pool ${poolAddress}...`);
    try {
      const walletRes = await this.client.getWallet({ id: this.walletId });
      const walletAddress = walletRes.data?.wallet?.address;

      const response = await this.client.createContractExecutionTransaction({
        walletId: this.walletId,
        contractAddress: poolAddress,
        abiFunctionSignature: "supply(address,uint256,address,uint16)",
        abiParameters: [usdcAddress, amountInUnits, walletAddress, 0],
        fee: { type: "level", config: { feeLevel: "MEDIUM" } },
      });

      const txId = response.data?.id;
      if (!txId) throw new Error("Supply failed, no txId returned.");
      console.log(`[Keeper] Supply Tx initiated: ${txId}`);
      await this.waitForConfirmation(txId);
      console.log(`[Keeper] Supply confirmed!`);
      return true;
    } catch (e) {
      console.error("[Keeper] Error supplying to Aave", e);
      return false;
    }
  }

  async depositMorpho(vaultAddress: string, amountInUnits: string) {
    console.log(`[Keeper] Depositing ${amountInUnits} USDC to Morpho vault ${vaultAddress}...`);
    try {
      const walletRes = await this.client.getWallet({ id: this.walletId });
      const walletAddress = walletRes.data?.wallet?.address;

      const response = await this.client.createContractExecutionTransaction({
        walletId: this.walletId,
        contractAddress: vaultAddress,
        abiFunctionSignature: "deposit(uint256,address)",
        abiParameters: [amountInUnits, walletAddress],
        fee: { type: "level", config: { feeLevel: "MEDIUM" } },
      });

      const txId = response.data?.id;
      if (!txId) throw new Error("Deposit failed, no txId returned.");
      console.log(`[Keeper] Deposit Tx initiated: ${txId}`);
      await this.waitForConfirmation(txId);
      console.log(`[Keeper] Deposit confirmed!`);
      return true;
    } catch (e) {
      console.error("[Keeper] Error depositing to Morpho", e);
      return false;
    }
  }

  private async waitForConfirmation(txId: string) {
    for (let i = 0; i < 60; i++) {
      try {
        const res = await this.client.getTransaction({ id: txId });
        const state = res.data?.transaction?.state;
        if (state === "COMPLETE") return;
        if (state === "FAILED") throw new Error("Transaction failed on-chain.");
      } catch (e) {
        // Ignore fetch errors, could be temporary
      }
      await new Promise(r => setTimeout(r, 2000)); // wait 2s
    }
    throw new Error("Transaction timed out waiting for confirmation.");
  }
}
