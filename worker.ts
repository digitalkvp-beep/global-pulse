import openNextWorker from "./.open-next/worker.js";
import { runHourlyAutomation, type CronEnv } from "./src/lib/cloudflare/cron";

const worker = {
  fetch: openNextWorker.fetch,
  async scheduled(
    _event: unknown,
    env: CronEnv,
    ctx: { waitUntil: (p: Promise<unknown>) => void }
  ) {
    ctx.waitUntil(
      runHourlyAutomation(env).then((res) => {
        console.log("[Cloudflare Cron] Hourly run complete:", JSON.stringify(res));
      })
    );
  },
};

export default worker;
