import { AtlasAgent } from "./AtlasAgent";

async function main() {
  console.log("=== Atlas: Agentic Multichain Yield Router ===");
  try {
    const agent = new AtlasAgent();
    // In a real scenario, this would run on a cron job or listen to a webhook.
    // For now, we just run a single evaluation loop for 10 USDC.
    await agent.runEvaluationLoop(10);
  } catch (e) {
    console.error("Failed to run Atlas Agent:", e);
  }
}

main();
