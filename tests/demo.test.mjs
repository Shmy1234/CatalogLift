import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const moduleUrl = new URL("../demo.mjs", import.meta.url);
const launcher = fileURLToPath(moduleUrl);

function cli(...args) {
  return spawnSync(process.execPath, [launcher, ...args], {
    encoding: "utf8",
    timeout: 35000,
  });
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

test("occupied port fails before running the build", async (t) => {
  const listener = createServer().listen(0, "127.0.0.1");
  await once(listener, "listening");
  t.after(() => listener.close());
  const { main } = await import(moduleUrl);
  const { port } = listener.address();
  await assert.rejects(
    main(["--no-open"], port),
    new RegExp(`Port ${port} is occupied`),
  );
});

test("startup failure reports the server exit without waiting for readiness", async () => {
  const { serve } = await import(moduleUrl);
  await assert.rejects(
    serve({ command: process.execPath, args: [] }, true),
    /Server exited before readiness/,
  );
});

test(
  "the real demo serves HTTP and releases its port on interrupt",
  { timeout: 90000 },
  async (t) => {
    const setup = [
      `const { main } = await import(${JSON.stringify(moduleUrl.href)})`,
      'process.once("message", () => process.emit("SIGINT"))',
      'try { await main(["--no-open"], 0) } finally { process.disconnect() }',
    ].join("\n");
    const demo = spawn(process.execPath, ["--input-type=module", "-e", setup], {
      stdio: ["ignore", "pipe", "inherit", "ipc"],
    });
    const closed = once(demo, "close");
    t.after(async () => {
      if (demo.connected) demo.send("stop");
      await closed;
    });
    for await (const line of createInterface({ input: demo.stdout })) {
      if (!line.startsWith("Ready:")) continue;
      const base = new URL(line.slice("Ready: ".length));
      const response = await fetch(new URL("/api/catalog", base), {
        signal: AbortSignal.timeout(5000),
      });
      assert.equal(response.status, 200);
      assert.equal((await response.json()).source, "demo");
      demo.send("stop");
      assert.deepEqual(await closed, [0, null]);
      const listener = createServer().listen(Number(base.port), "127.0.0.1");
      await once(listener, "listening");
      await new Promise((resolve) => listener.close(resolve));
      return;
    }
    assert.fail(
      `Demo exited without reaching readiness: ${JSON.stringify(await closed)}`,
    );
  },
);
