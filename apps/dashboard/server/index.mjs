import { createServer } from "node:http";
import { ChildProcess, execFile, fork, spawn } from "node:child_process";
import {
  mkdir,
  readFile,
  readdir,
  realpath,
  rename,
  lstat,
  writeFile,
  unlink,
} from "node:fs/promises";
import {
  basename,
  dirname,
  isAbsolute,
  join,
  relative,
  resolve,
  sep,
} from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { createRequire } from "node:module";
import { Worker } from "node:worker_threads";
import { parseArgs } from "node:util";
import { z } from "zod";
import { runBenchmark } from "@realitycheck/core";
import { rules } from "@realitycheck/rules";
import {
  severities,
  scanResultSchema,
  testResultSchema,
} from "@realitycheck/shared";
import { reporters } from "@realitycheck/reporter";
import { normalizeResults, suites } from "./results.mjs";

const repo = fileURLToPath(new URL("../../../", import.meta.url));
const dist = fileURLToPath(new URL("../dist/", import.meta.url));
const args = parseArgs({
  options: {
    root: { type: "string" },
    port: { type: "string" },
    data: { type: "string" },
  },
}).values;
const root = await realpath(resolve(args.root ?? process.cwd()));
const storage = resolve(
  args.data ?? process.env.REALITYCHECK_DATA ?? join(repo, ".realitycheck"),
);
await mkdir(storage, { recursive: true, mode: 0o700 });
if ((await realpath(storage)) !== storage)
  throw new Error("Dashboard storage must use a direct path.");
const html = await readFile(join(dist, "index.html")).catch(() => {
  throw new Error(
    "Dashboard build missing. Run pnpm build before starting the server.",
  );
});
const assets = new Set(await readdir(join(dist, "assets")));
const key = randomBytes(32).toString("hex");
const clients = new Set();
const audits = [];
let job = null;
let runner = null;
let testRun = null;
let benchmark = null;
let runtime = null;
const scanSchema = z.strictObject({
  path: z.string().trim().min(1).max(1024),
  rules: z
    .array(z.enum(rules.map(({ id }) => id)))
    .min(1)
    .max(rules.length),
  severity: z.enum(severities),
  exclude: z.array(z.string().trim().min(1).max(200)).max(25),
});
const testSchema = z.strictObject({
  mode: z.enum(["all", "unit", "integration", "failed"]),
});
const idSchema = z.uuid();
const require = createRequire(join(repo, "package.json"));

async function restore() {
  const entries = (await readdir(storage, { withFileTypes: true })).filter(
    (entry) =>
      entry.isFile() &&
      /^(?:audit-[\da-f-]{36}|tests|benchmark|runtime)\.json$/.test(entry.name),
  );
  for (const { name } of entries) {
    try {
      const file = join(storage, name);
      if ((await lstat(file)).size > 8_000_000) continue;
      const saved = JSON.parse(await readFile(file, "utf8"));
      if (name === "tests.json") testRun = testResultSchema.parse(saved);
      else if (name === "benchmark.json") benchmark = saved;
      else if (name === "runtime.json") runtime = saved;
      else if (
        saved &&
        idSchema.safeParse(saved.id).success &&
        typeof saved.timestamp === "string" &&
        typeof saved.path === "string" &&
        Array.isArray(saved.report?.findings) &&
        saved.report?.statistics
      ) {
        audits.push({ ...saved, report: scanResultSchema.parse(saved.report) });
      }
    } catch {
      console.warn("Ignored an unreadable local dashboard record.");
    }
  }
  audits.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

async function store(name, value) {
  const target = join(storage, name);
  const temporary = join(storage, randomUUID() + ".tmp");
  try {
    const content = JSON.stringify(value);
    if (Buffer.byteLength(content) > 8_000_000)
      throw new Error("The result exceeds the dashboard storage limit.");
    await writeFile(temporary, content, { mode: 0o600, flag: "wx" });
    await rename(temporary, target);
  } finally {
    await unlink(temporary).catch(() => {});
  }
}

function gitCommit(directory) {
  return new Promise((resolveCommit) => {
    execFile(
      "git",
      ["rev-parse", "--verify", "HEAD"],
      {
        cwd: directory,
        timeout: 1200,
        windowsHide: true,
      },
      (error, stdout) => {
        const value = stdout?.trim();
        resolveCommit(
          !error && /^[a-f0-9]{40,64}$/.test(value) ? value : undefined,
        );
      },
    );
  });
}

function state() {
  return {
    root,
    job,
    audits: audits.map(({ report, ...audit }) => ({
      ...audit,
      framework: report.framework,
      findings: report.findings.length,
      duration: report.statistics.durationMs,
    })),
    testRun,
    benchmark,
    runtime,
  };
}

function broadcast(event = "state") {
  const data = event === "progress" ? job : state();
  const message = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const client of clients) {
    if (client.writableNeedDrain && client.writableLength > 1_000_000)
      client.destroy();
    else client.write(message);
  }
}

async function scanTarget(input) {
  if (isAbsolute(input))
    throw new Error("Enter a path relative to the authorized directory.");
  const target = resolve(root, input);
  const path = relative(root, target);
  if (path === ".." || path.startsWith(".." + sep) || isAbsolute(path))
    throw new Error("The project must stay within the authorized directory.");
  if (
    (await realpath(target).catch(() => null)) !== target ||
    !(await lstat(target)).isDirectory()
  ) {
    throw new Error(
      "Choose an existing project directory outside symbolic links.",
    );
  }
  return target;
}

function finish(status, detail) {
  job = { ...job, status, detail };
  runner = null;
  broadcast();
}

function startJob(kind, detail) {
  job = {
    kind,
    detail,
    id: randomUUID(),
    status: "running",
    startedAt: new Date().toISOString(),
  };
  broadcast("progress");
}

function startAudit(input, target) {
  const worker = new Worker(new URL("./audit.mjs", import.meta.url), {
    workerData: { ...input, target, boundary: root },
  });
  runner = worker;
  startJob("audit", "Discovering and analyzing project files…");
  const { id, startedAt } = job;
  worker.on("message", async (message) => {
    if (runner !== worker || job.status !== "running") return;
    if (message.detail) {
      job.detail = message.detail;
      broadcast("progress");
    } else if (message.report) {
      job.status = "saving";
      job.detail = "Saving the audit report…";
      broadcast("progress");
      try {
        const record = {
          id,
          timestamp: startedAt,
          commit: await gitCommit(target),
          path: input.path,
          options: input,
          report: message.report,
        };
        await store(`audit-${id}.json`, record);
        audits.unshift(record);
        finish("completed", "Audit report ready");
      } catch {
        finish("failed", "The audit report could not be saved.");
      }
    } else if (message.error) finish("failed", message.error);
  });
  worker.on("error", () => {
    if (runner === worker)
      finish("failed", "The audit worker stopped unexpectedly.");
  });
  worker.on("exit", () => {
    if (runner === worker && job.status === "running")
      finish("failed", "The audit ended without a report.");
  });
}

function startTests(mode) {
  const failed =
    testRun?.cases.filter((entry) =>
      ["failed", "timed-out"].includes(entry.status),
    ) ?? [];
  if (mode === "failed" && !failed.length)
    throw new Error("There are no failed tests to rerun.");
  const locations =
    mode === "all"
      ? Object.values(suites)
      : mode === "failed"
        ? [...new Set(failed.map(({ file }) => file))]
        : [suites[mode]];
  if (
    locations.some(
      (file) =>
        !/^tests\/(unit|integration)(?:\/[\w./-]+\.test\.ts)?$/.test(file) ||
        file.includes(".."),
    )
  ) {
    throw new Error("The saved test files no longer match the test registry.");
  }
  const filter =
    mode === "failed"
      ? [
          "--testNamePattern",
          `^(?:${failed.map(({ name }) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})$`,
        ]
      : [];
  const output = join(storage, `vitest-${randomUUID()}.tmp`);
  const child = spawn(
    process.execPath,
    [
      join(dirname(require.resolve("vitest/package.json")), "vitest.mjs"),
      "run",
      "--pool=threads",
      "--reporter=dot",
      "--reporter=json",
      "--outputFile.json",
      output,
      ...filter,
      ...locations,
    ],
    {
      cwd: repo,
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    },
  );
  runner = child;
  startJob("tests", "Vitest is running…");
  let log = "";
  const timer = setTimeout(() => {
    if (runner !== child) return;
    child.kill();
    finish("failed", "The Vitest run exceeded two minutes.");
  }, 120_000);
  for (const stream of [child.stdout, child.stderr])
    stream.on("data", (chunk) => {
      // Keep live output useful without publishing arbitrary runner stdout.
      for (const line of chunk.toString().split("\n")) {
        const summary = line.match(
          /^\s*(?:Test Files|Tests|Duration)\s+([\w ().|+:-]+)$/,
        );
        if (summary) log = (log + summary[0].trim() + "\n").slice(-2000);
      }
      if (runner === child && log && job.detail !== log) {
        job.detail = log;
        broadcast("progress");
      }
    });
  child.on("error", () => {
    if (runner === child) finish("failed", "Vitest could not start.");
  });
  child.on("close", async (exitCode, signal) => {
    clearTimeout(timer);
    try {
      if (runner !== child) return;
      const { startedAt } = job;
      job.status = "saving";
      const info = await lstat(output);
      if (!info.isFile() || info.size > 8_000_000)
        throw new Error("Invalid Vitest report");
      const raw = JSON.parse(await readFile(output, "utf8"));
      const result = testResultSchema.parse(
        normalizeResults(
          raw,
          repo,
          {
            timestamp: startedAt,
            duration: Date.now() - Date.parse(startedAt),
            mode,
            log,
            commit: await gitCommit(repo),
          },
          exitCode,
        ),
      );
      await store("tests.json", result);
      testRun = result;
      const hasFailedCases = result.cases.some(
        ({ status }) => status === "failed" || status === "timed-out",
      );
      const runnerFailure =
        signal !== null || (exitCode !== 0 && !hasFailedCases);
      finish(
        runnerFailure ? "failed" : "completed",
        runnerFailure
          ? "Vitest stopped without a normal test result."
          : result.success
            ? "Vitest passed"
            : "Vitest reported failures",
      );
    } catch {
      if (runner === child)
        finish("failed", "Vitest stopped before producing a readable report.");
    } finally {
      await unlink(output).catch(() => {});
    }
  });
}

function startRuntime(input) {
  const child = fork(
    fileURLToPath(new URL("./runtime-job.mjs", import.meta.url)),
    [],
    {
      cwd: repo,
      stdio: ["ignore", "ignore", "ignore", "ipc"],
    },
  );
  runner = child;
  startJob("runtime", "Chromium is checking the authorized application…");
  const timer = setTimeout(() => {
    if (runner !== child || job.status !== "running") return;
    child.kill();
    finish("failed", "Runtime verification exceeded two minutes.");
  }, 120_000);
  child.on("message", async (message) => {
    if (runner !== child || job.status !== "running") return;
    if (message.error) return finish("failed", message.error);
    job.status = "saving";
    try {
      await store("runtime.json", message.result);
      runtime = message.result;
      finish("completed", "Browser report ready");
    } catch {
      finish("failed", "The browser report could not be saved.");
    }
  });
  child.on("error", () => {
    if (runner === child)
      finish("failed", "The browser runner could not start.");
  });
  child.on("exit", () => {
    clearTimeout(timer);
    if (runner === child && job.status === "running")
      finish("failed", "The browser runner ended without a report.");
  });
  child.send(input, (error) => {
    if (error && runner === child)
      finish("failed", "The browser runner did not accept the job.");
  });
}

function authorized(req) {
  const token = req.headers["x-realitycheck-key"];
  return (
    typeof token === "string" &&
    token.length === key.length &&
    timingSafeEqual(Buffer.from(token), Buffer.from(key))
  );
}
async function body(req, schema) {
  if (!/^application\/json(?:;|$)/i.test(req.headers["content-type"] ?? ""))
    throw new Error("Send an application/json request.");
  let content = "";
  for await (const chunk of req) {
    content += chunk;
    if (Buffer.byteLength(content) > 32_000)
      throw new Error("The request is too large.");
  }
  return schema.parse(JSON.parse(content));
}
function send(res, status, value, type = "application/json; charset=utf-8") {
  res.writeHead(status, { "Content-Type": type });
  res.end(type.startsWith("application/json") ? JSON.stringify(value) : value);
}

await restore();
const server = createServer(async (req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  );
  const host = req.headers.host;
  const address = server.address();
  if (
    !address ||
    ![`127.0.0.1:${address.port}`, `localhost:${address.port}`].includes(
      host,
    ) ||
    (req.headers.origin && req.headers.origin !== `http://${host}`) ||
    req.headers["sec-fetch-site"] === "cross-site"
  )
    return send(res, 403, { error: "Origin denied." });
  try {
    const path = new URL(req.url, `http://${host}`).pathname;
    if (req.method === "GET") {
      if (path === "/") return send(res, 200, html, "text/html; charset=utf-8");
      if (
        path.startsWith("/assets/") &&
        assets.has(basename(path)) &&
        path === "/assets/" + basename(path)
      ) {
        return send(
          res,
          200,
          await readFile(join(dist, path)),
          path.endsWith(".css")
            ? "text/css; charset=utf-8"
            : "text/javascript; charset=utf-8",
        );
      }
      if (path === "/api/state")
        return send(res, 200, {
          ...state(),
          key,
          rules: rules.map(
            ({ id, name, severity, description, recommendation }) => ({
              id,
              name,
              severity,
              description,
              recommendation,
            }),
          ),
        });
      if (path === "/api/events") {
        res.writeHead(200, {
          "Content-Type": "text/event-stream",
          Connection: "keep-alive",
        });
        res.write(`event: state\ndata: ${JSON.stringify(state())}\n\n`);
        clients.add(res);
        res.on("close", () => clients.delete(res));
        return;
      }
      if (path.startsWith("/api/audit/")) {
        const [, , , id, format] = path.split("/");
        if (!idSchema.safeParse(id).success)
          return send(res, 404, { error: "Audit not found." });
        const audit = audits.find((record) => record.id === id);
        if (!audit) return send(res, 404, { error: "Audit not found." });
        if (!format) return send(res, 200, audit);
        const types = {
          json: "application/octet-stream",
          html: "application/octet-stream",
          sarif: "application/octet-stream",
          markdown: "application/octet-stream",
        };
        if (Object.hasOwn(types, format)) {
          const ext = format === "markdown" ? "md" : format;
          res.setHeader(
            "Content-Disposition",
            `attachment; filename="realitycheck.${ext}"`,
          );
          return send(res, 200, reporters[format](audit.report), types[format]);
        }
      }
      return send(res, 404, { error: "Route not found." });
    }
    if (req.method !== "POST" || !authorized(req))
      return send(res, 403, { error: "Request unauthorized." });
    if (path === "/api/cancel") {
      if (!runner || job.status !== "running")
        return send(res, 409, { error: "There is no running job to cancel." });
      if (runner instanceof ChildProcess) runner.kill();
      else void runner.terminate();
      finish("cancelled", "Execution cancelled");
      return send(res, 200, { ok: true });
    }
    if (runner)
      return send(res, 409, { error: "Wait for the current job to finish." });
    if (path === "/api/audit") {
      const input = await body(req, scanSchema);
      const target = await scanTarget(input.path);
      if (runner)
        return send(res, 409, { error: "Wait for the current job to finish." });
      startAudit(input, target);
    } else if (path === "/api/tests") {
      const input = await body(req, testSchema);
      if (runner)
        return send(res, 409, { error: "Wait for the current job to finish." });
      startTests(input.mode);
    } else if (path === "/api/runtime") {
      const input = await body(
        req,
        z.discriminatedUnion("mode", [
          z.strictObject({
            mode: z.literal("passive"),
            url: z.string().min(1).max(1000),
          }),
          z.strictObject({
            mode: z.literal("contract"),
            source: z.string().min(1).max(25_000),
            allowInteractions: z.boolean(),
          }),
        ]),
      );
      if (runner)
        return send(res, 409, { error: "Wait for the current job to finish." });
      startRuntime(input);
    } else if (path === "/api/benchmark") {
      const result = runBenchmark();
      await store("benchmark.json", result);
      benchmark = result;
      broadcast();
    } else return send(res, 404, { error: "Route not found." });
    return send(res, 202, { ok: true });
  } catch (error) {
    send(res, 400, {
      error:
        error instanceof z.ZodError
          ? "The request fields are invalid."
          : error.message,
    });
  }
});

const port = Number(args.port ?? 4173);
if (!Number.isInteger(port) || port < 0 || port > 65535)
  throw new Error("Invalid dashboard port.");
server.listen(port, "127.0.0.1", () =>
  console.log(
    `RealityCheck dashboard at http://127.0.0.1:${server.address().port}`,
  ),
);
