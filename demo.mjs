import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdirSync } from "node:fs";
import { createServer } from "node:net";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createInterface } from "node:readline";

const root = dirname(fileURLToPath(import.meta.url));
const startupTimeout = 20000;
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
      [
        ...args,
        "-c",
        "import sys; print(sys.executable) if sys.version_info >= (3, 11) else sys.exit(1)",
      ],
      {
        cwd: root,
        env: environment,
        stdio: ["ignore", "pipe", "ignore"],
        encoding: "utf8",
        timeout: 5000,
      },
    );
    if (result.status === 0 && result.stdout.trim())
      return { command: result.stdout.trim(), args: [] };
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
  if (result.status !== 0)
    throw new Error(`${command} failed with exit status ${result.status}.`);
}

function npm(args) {
  if (process.platform === "win32") {
    run(["npm.cmd", "--prefix", "web", ...args].join(" "), [], { shell: true });
  } else {
    run("npm", ["--prefix", "web", ...args]);
  }
}

function requireAvailablePort(port) {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once("error", (error) => {
      reject(
        error.code === "EADDRINUSE"
          ? new Error(
              `Port ${port} is occupied. Stop the existing server and retry.`,
            )
          : error,
      );
    });
    probe.listen(port, "127.0.0.1", () => probe.close(resolve));
  });
}

function openBrowser(address) {
  const launch =
    process.platform === "win32"
      ? ["explorer.exe", [address.href]]
      : process.platform === "darwin"
        ? ["open", [address.href]]
        : ["xdg-open", [address.href]];
  const browser = spawn(launch[0], launch[1], {
    stdio: "ignore",
    detached: true,
  });
  browser.once("error", () => console.log(`Open ${address} in your browser.`));
  browser.unref();
}

function watchServer(server) {
  let spawnError;
  server.once("error", (error) => {
    spawnError = error;
  });
  const closed = new Promise((resolve) => {
    server.once("close", (code, signal) =>
      resolve({ code, signal, spawnError }),
    );
  });
  const stop = () => {
    if (server.exitCode !== null || server.signalCode !== null) return;
    server.kill();
    const timer = setTimeout(() => server.kill("SIGKILL"), 3000);
    timer.unref();
    void closed.then(() => clearTimeout(timer));
  };
  return { closed, stop };
}

async function readAddress(output, closed, signal) {
  const readline = createInterface({ input: output });
  try {
    const ready = once(readline, "line", { signal });
    const earlyExit = closed.then(({ code, signal, spawnError }) => {
      throw (
        spawnError ??
        new Error(`Server exited before readiness (${code ?? signal}).`)
      );
    });
    const [line] = await Promise.race([ready, earlyExit]);
    const match = /^CatalogLift on (\S+)/.exec(line);
    if (!match) throw new Error("Unexpected server startup output.");
    return new URL(match[1]);
  } finally {
    readline.close();
  }
}

export async function serve(python, noOpen, port = 8000) {
  const server = spawn(
    python.command,
    [
      ...python.args,
      "-u",
      "-m",
      "cataloglift",
      "serve",
      "artifacts/demo/catalog.csv",
      "--port",
      String(port),
    ],
    { cwd: root, env: environment, stdio: ["ignore", "pipe", "inherit"] },
  );
  const { closed, stop } = watchServer(server);
  const shutdown = new AbortController();
  const onSignal = () => {
    if (shutdown.signal.aborted) return;
    shutdown.abort();
    stop();
  };
  process.on("SIGINT", onSignal);
  process.on("SIGTERM", onSignal);
  try {
    const deadline = AbortSignal.any([
      shutdown.signal,
      AbortSignal.timeout(startupTimeout),
    ]);
    const address = await readAddress(server.stdout, closed, deadline);
    if (!shutdown.signal.aborted) {
      console.log(
        `\nReady: ${address.href}\nSynthetic catalog; deterministic assistant. Press Ctrl+C to stop.`,
      );
      if (!noOpen) openBrowser(address);
    }
    const { code, signal } = await closed;
    if (!shutdown.signal.aborted)
      throw new Error(`Server stopped unexpectedly (${code ?? signal}).`);
  } catch (error) {
    if (!shutdown.signal.aborted) {
      if (error.cause?.name === "TimeoutError")
        throw new Error("Timed out waiting for the demo server.");
      throw error;
    }
  } finally {
    stop();
    await closed;
    process.removeListener("SIGINT", onSignal);
    process.removeListener("SIGTERM", onSignal);
  }
}

export async function main(args, port = 8000) {
  if (args.some((arg) => !["--no-open", "--check", "--help"].includes(arg)))
    throw new Error("Unknown option. Run node demo.mjs --help.");
  if (args.includes("--help")) {
    console.log(
      "Usage: node demo.mjs [--no-open | --check]\nBuild, seed, evaluate and open the local demo. Requires Node 22+ and Python 3.11+.\n--check checks prerequisites without installing or building.",
    );
    return;
  }
  if (Number(process.versions.node.split(".")[0]) < 22)
    throw new Error("Node 22+ is required.");
  const python = findPython();
  if (args.includes("--check")) {
    console.log(
      `Ready: Node ${process.versions.node}, Python (${python.command}).`,
    );
    return;
  }
  await requireAvailablePort(port);
  if (!existsSync(join(root, "web", "node_modules", "vite", "package.json")))
    npm(["ci"]);
  npm(["run", "build"]);
  mkdirSync(join(root, "artifacts", "demo"), { recursive: true });
  const execute = (...command) =>
    run(python.command, [...python.args, "-m", "cataloglift", ...command]);
  execute("generate", "artifacts/demo/catalog.csv", "--count", "200");
  execute("eval", "--json", "artifacts/demo/evaluation.json");
  await serve(python, args.includes("--no-open"), port);
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(`Demo: ${error.message}`);
    process.exitCode = 1;
  });
}
