import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  mkdirSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const temp = mkdtempSync(join(tmpdir(), "realitycheck-pack-"));
const archiveDir = join(temp, "archives");
const consumer = join(temp, "consumer");
const packages = [
  "shared",
  "parser",
  "rules",
  "core",
  "reporter",
  "runtime",
  "cli",
];
const packageManager = process.env.npm_execpath;
const pnpm = (args, options) =>
  packageManager && /\.(?:m?js|cjs)$/.test(packageManager)
    ? execFileSync(process.execPath, [packageManager, ...args], options)
    : execFileSync("pnpm", args, options);
try {
  mkdirSync(archiveDir);
  mkdirSync(consumer);
  for (const name of packages) {
    pnpm(["pack", "--pack-destination", archiveDir], {
      cwd: resolve("packages", name),
      stdio: "inherit",
    });
  }
  writeFileSync(join(consumer, "package.json"), '{"private":true}\n');
  const archives = readdirSync(archiveDir)
    .filter((file) => file.endsWith(".tgz"))
    .map((file) => join(archiveDir, file));
  if (archives.length !== packages.length)
    throw new Error("A package archive is missing.");
  execFileSync(
    "npm",
    ["install", "--ignore-scripts", "--no-audit", "--no-fund", ...archives],
    {
      cwd: consumer,
      stdio: "inherit",
      env: { ...process.env, npm_config_cache: join(temp, "npm-cache") },
    },
  );
  const cli = join(
    consumer,
    "node_modules",
    "@realitycheck",
    "cli",
    "dist",
    "index.js",
  );
  const result = JSON.parse(
    execFileSync(
      process.execPath,
      [cli, "scan", resolve("examples/broken-react-app"), "--format", "json"],
      { encoding: "utf8", cwd: consumer },
    ),
  );
  if (result.findings.length !== 5)
    throw new Error(
      "The packaged scanner did not emit the five expected findings.",
    );
  const benchmark = JSON.parse(
    execFileSync(process.execPath, [cli, "benchmark"], {
      encoding: "utf8",
      cwd: consumer,
    }),
  );
  if (benchmark.tp + benchmark.tn !== benchmark.cases.length)
    throw new Error("The packaged benchmark has unexpected classifications.");
  if (process.env.REALITYCHECK_PACK_DIR) {
    const { copyFileSync } = await import("node:fs");
    mkdirSync(process.env.REALITYCHECK_PACK_DIR, { recursive: true });
    for (const file of archives)
      copyFileSync(
        file,
        join(process.env.REALITYCHECK_PACK_DIR, file.split(/[\\/]/).at(-1)),
      );
  }
  console.log(
    `Verified ${archives.length} package archives and the installed CLI.`,
  );
} finally {
  rmSync(temp, { recursive: true, force: true });
}
