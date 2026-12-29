import openNextWorker from "./.open-next/worker.js";
import { runHourlyAutomation, type CronEnv } from "./src/lib/cloudflare/cron";

const worker = {
  async fetch(request: Request, env: CronEnv, ctx: unknown) {
    const url = new URL(request.url);
    if (url.hostname.endsWith(".workers.dev")) {
      return Response.redirect(
        `https://globalpulsedaily.co.in${url.pathname}${url.search}`,
        301
      );
    }
    return openNextWorker.fetch(request, env, ctx);
  },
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
