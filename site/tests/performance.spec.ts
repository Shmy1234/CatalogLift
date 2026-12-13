import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
test("home Lighthouse", async ({ baseURL }) => {
  execFileSync(
    process.execPath,
    [
      "node_modules/lighthouse/cli/index.js",
      baseURL!,
      "--quiet",
      "--chrome-flags=--headless --disable-gpu --no-first-run --no-sandbox",
      "--only-categories=performance,accessibility",
      "--output=json",
      "--output-path=.lh.json",
    ],
    { windowsHide: true, stdio: "inherit" },
  );
  const report = JSON.parse(readFileSync(".lh.json", "utf8"));
  const { performance, accessibility } = report.categories;
  console.log(
    "Lighthouse",
    performance.score,
    accessibility.score,
    report.audits["largest-contentful-paint"].displayValue,
    report.audits["cumulative-layout-shift"].displayValue,
  );
  expect(performance.score).toBeGreaterThanOrEqual(0.9);
  expect(accessibility.score).toBeGreaterThanOrEqual(0.9);
});
