import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { createServer } from "node:net";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout } from "node:timers/promises";

const root = dirname(fileURLToPath(import.meta.url));
const address = "http://127.0.0.1:8000";
const environment = { ...process.env, PYTHONPATH: join(root, "src") };

function findPython() {
  const candidates = [
    [join(root, ".venv", "Scripts", "python.exe")],
    [join(root, ".venv", "bin", "python")],
    ["python"],
    ["python3"],
    ["py", "-3"],
  ];
  for (const [command, ...args] of candidates) {
    const result = spawnSync(
      command,
      [...args, "-c", "import sys; sys.exit(sys.version_info < (3, 11))"],
      {
        cwd: root,
        env: environment,
        stdio: "ignore",
        timeout: 5000,
      },
    );
    if (result.status === 0) return { command, args };
  }
  throw new Error(
    "Python 3.11+ could not start. Install Python or use the devcontainer; no environment was changed.",
  );
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: root,
    env: environment,
    stdio: "inherit",
    ...options,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} failed with exit status ${result.status}.`);
}

function npm(args) {
  const command = process.platform === "win32" ? "npm.cmd" : "npm";
  run(command, ["--prefix", "web", ...args], { shell: process.platform === "win32" });
}

function requireAvailablePort() {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once("error", () =>
      reject(new Error("Port 8000 is occupied. Stop the existing server and retry.")),
    );
    probe.listen(8000, "127.0.0.1", () => probe.close(resolve));
  });
}

async function waitForServer(server) {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (server.exitCode !== null) throw new Error("The demo server exited before it became ready.");
    try {
      const response = await fetch(`${address}/api/catalog`, { signal: AbortSignal.timeout(1000) });
      if (response.ok) return;
    } catch {
      if (server.exitCode !== null) throw new Error("The demo server could not start.");
    }
    await setTimeout(200);
  }
  throw new Error("Timed out waiting for the demo API. Check the server output above.");
}

function openBrowser() {
  const launch =
    process.platform === "win32"
      ? ["explorer.exe", [address]]
      : process.platform === "darwin"
        ? ["open", [address]]
        : ["xdg-open", [address]];
  const browser = spawn(launch[0], launch[1], { stdio: "ignore", detached: true });
  browser.once("error", () => console.log(`Open ${address} in your browser.`));
  browser.unref();
}

async function serve(python, noOpen) {
  const server = spawn(
    python.command,
    [...python.args, "-u", "-m", "cataloglift", "serve", "artifacts/demo/catalog.csv"],
    {
      cwd: root,
      env: environment,
      stdio: "inherit",
    },
  );
  server.once("error", (error) => {
    console.error(error.message);
  });
  const stop = () => {
    server.kill();
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  server.once("exit", (code) => {
    process.removeListener("SIGINT", stop);
    process.removeListener("SIGTERM", stop);
    process.exitCode = code ?? 0;
  });
  try {
    await waitForServer(server);
    console.log(
      `\nReady: ${address}\nSynthetic catalog; deterministic assistant. Press Ctrl+C to stop.`,
    );
    if (!noOpen) openBrowser();
  } catch (error) {
    server.kill();
    throw error;
  }
}

async function main() {
  const args = process.argv.slice(2);
  if (args.some((arg) => !["--no-open", "--check", "--help"].includes(arg)))
    throw new Error("Unknown option. Run node demo.mjs --help.");
  if (args.includes("--help")) {
    console.log(
      "Usage: node demo.mjs [--no-open | --check]\nBuild, seed, evaluate and open the local demo. Requires Node 22+ and Python 3.11+.\n--check checks prerequisites without installing or building.",
    );
    return;
  }
  if (Number(process.versions.node.split(".")[0]) < 22) throw new Error("Node 22+ is required.");
  const python = findPython();
  if (args.includes("--check")) {
    console.log(`Ready: Node ${process.versions.node}, Python (${python.command}).`);
    return;
  }
  await requireAvailablePort();
  if (!existsSync(join(root, "web", "node_modules"))) npm(["ci"]);
  npm(["run", "build"]);
  mkdirSync(join(root, "artifacts", "demo"), { recursive: true });
  const execute = (...command) =>
    run(python.command, [...python.args, "-m", "cataloglift", ...command]);
  execute("generate", "artifacts/demo/catalog.csv", "--count", "200");
  execute("eval", "--json", "artifacts/demo/evaluation.json");
  await serve(python, args.includes("--no-open"));
}

main().catch((error) => {
  console.error(`Demo: ${error.message}`);
  process.exitCode = 1;
});
