import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";
if (existsSync(".env")) process.loadEnvFile(".env");
const baseURL = process.env.BETTER_AUTH_URL || "http://localhost:3148";
if (
  !/^postgres(ql)?:\/\/[^/]*@(localhost|127\.0\.0\.1)(:\d+)?\/cataloglift_(dev|test)$/.test(
    process.env.DATABASE_URL || "",
  ) ||
  !/^http:\/\/localhost:\d+$/.test(baseURL)
)
  throw Error("Run against local cataloglift_dev or cataloglift_test only");
export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  workers: 1,
  timeout: 180000,
  use: {
    baseURL,
    channel: process.env.CI ? undefined : "chrome",
    viewport: { width: 1440, height: 940 },
    colorScheme: "light",
    reducedMotion: "reduce",
  },
  webServer: {
    command: "npm run start -- -p " + new URL(baseURL).port,
    url: baseURL,
    env: {
      GUEST_DAILY_AI_LIMIT: "1",
      OPENAI_API_KEY: "",
      TURNSTILE_SECRET_KEY: "",
    },
    timeout: 90000,
  },
});
