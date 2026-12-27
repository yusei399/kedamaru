import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const action = process.argv[2];
if (!["config", "migrate", "deploy"].includes(action)) {
  console.error("Usage: node scripts/cloudflare.mjs config|migrate|deploy");
  process.exit(1);
}

const state = JSON.parse(execFileSync("terraform", ["-chdir=infra", "output", "-json", "worker_config"], { encoding: "utf8" }));
const local = JSON.parse(readFileSync("wrangler.jsonc", "utf8"));
const config = {
  ...local,
  name: state.worker_name,
  account_id: state.account_id,
  workers_dev: state.workers_dev,
  preview_urls: false,
  d1_databases: [{
    ...local.d1_databases[0],
    database_id: state.d1_id,
    database_name: state.d1_name,
  }],
  r2_buckets: state.media_bucket ? [{ binding: "MEDIA", bucket_name: state.media_bucket }] : [],
  vars: {
    DEMO_MODE: "false",
    SITE_ORIGIN: state.site_origin,
    ...(state.video_base_url ? { VIDEO_BASE_URL: state.video_base_url } : {}),
    ...(state.support_email ? { SUPPORT_EMAIL: state.support_email } : {}),
  },
};
const file = "wrangler.production.json";
writeFileSync(file, JSON.stringify(config, null, 2) + "\n");
if (action !== "config") {
  const args = action === "migrate" ? ["d1", "migrations", "apply", "DB", "--remote"] : ["deploy"];
  const result = spawnSync("npx", ["--no-install", "wrangler", ...args, "--config", file], { stdio: "inherit" });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}
