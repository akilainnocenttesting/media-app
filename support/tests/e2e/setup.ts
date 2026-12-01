import type { FullConfig } from "@playwright/test";
import { manage, sql } from "./helpers";

export default function setup(config: FullConfig) {
  sql("DROP DATABASE IF EXISTS news_e2e WITH (FORCE)", "postgres");
  sql("CREATE DATABASE news_e2e", "postgres");
  manage("migrate", "-v0");
  manage("shell", "-v0", "-c", "from newsplatform.common.redis import cache; cache().flushdb()");
  // The website's data cache too (playwright.web.config.ts, REDIS_URL …/7): a fresh seed must not meet old answers.
  manage("shell", "-v0", "-c", "import redis; redis.Redis.from_url('redis://127.0.0.1:6379/7').flushdb()");
  // The website is measured and tested at a real day's volume (final step S9): 300 stories, so lists have older
  // pages and Home is as full as it gets. The admin's tests need only a few.
  const website =
    config.configFile?.endsWith("playwright.web.config.ts") && process.env.SCREENS !== "m2-themes";
  const real = website || (process.env.SCREENS && process.env.SCREENS !== "m2-themes");
  const [posts, images, videos] = real ? [300, 28, 6] : [40, 10, 2];
  manage("seed_demo", `--posts=${posts}`, `--images=${images}`, `--videos=${videos}`);
}
