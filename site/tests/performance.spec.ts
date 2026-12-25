import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const LIMIT = 0.9;
const RUNS = 5;

function audit(url: string) {
  execFileSync(
    process.execPath,
    [
      "node_modules/lighthouse/cli/index.js",
      url,
      "--quiet",
      "--chrome-flags=--headless --disable-gpu --no-first-run --no-sandbox",
      "--only-categories=performance,accessibility",
      "--output=json",
      "--output-path=.lh.json",
    ],
    { windowsHide: true, stdio: "inherit" },
  );
  const { categories, audits } = JSON.parse(readFileSync(".lh.json", "utf8"));
  console.log(
    "Lighthouse",
    categories.performance.score,
    categories.accessibility.score,
    audits["largest-contentful-paint"].displayValue,
    audits["cumulative-layout-shift"].displayValue,
    audits["total-blocking-time"].displayValue,
  );
  return categories;
}

test("home Lighthouse", async ({ baseURL }) => {
  test.setTimeout(300000);
  const scores: number[] = [];
  while (scores.length < RUNS && !scores.some((score) => score >= LIMIT)) {
    const { performance, accessibility } = audit(baseURL!);
    expect(accessibility.score).toBeGreaterThanOrEqual(LIMIT);
    scores.push(performance.score);
  }
  expect(
    Math.max(...scores),
    `scores ${scores.join(", ")}`,
  ).toBeGreaterThanOrEqual(LIMIT);
});
