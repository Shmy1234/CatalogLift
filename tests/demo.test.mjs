import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const launcher = fileURLToPath(new URL("../demo.mjs", import.meta.url));

function cli(...args) {
  return spawnSync(process.execPath, [launcher, ...args], { encoding: "utf8", timeout: 35000 });
}

test("help prints usage without preparing the demo", () => {
  const result = cli("--help");
  assert.equal(result.status, 0);
  assert.match(result.stdout, /Usage: node demo.mjs/);
  assert.doesNotMatch(result.stdout, /vite build|synthetic items/);
});

test("unknown options fail even when help was requested", () => {
  const result = cli("--help", "--typo");
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Unknown option/);
});

test("check locates Python without building", () => {
  const result = cli("--check");
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Ready: Node .*Python/);
  assert.doesNotMatch(result.stdout, /vite build|synthetic items/);
});
