import { execFileSync, spawnSync } from "node:child_process";
import {
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { scan } from "../../packages/core/dist/index.js";
import { configSchema } from "../../packages/shared/dist/index.js";
import { html, json, sarif } from "../../packages/reporter/dist/index.js";

let root: string;
const stub = "const action = () => {}; <button onClick={action}/>;";
const cli = resolve("packages/cli/dist/index.js");
const invoke = (...args: string[]) =>
  spawnSync(process.execPath, [cli, ...args], { cwd: root, encoding: "utf8" });

beforeEach(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), "realitycheck-")));
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

test("empty directories are valid", async () => {
  expect((await scan(root)).statistics).toMatchObject({
    discovered: 0,
    scanned: 0,
  });
});

test("scoped gitignore, default exclusions, syntax errors, binary and oversized files", async () => {
  await writeFile(join(root, "package.json"), '{"dependencies":{"react":"*"}}');
  await writeFile(join(root, ".gitignore"), "ignored/\n*.jsx\n");
  for (const dir of ["src", "ignored", "node_modules", "fixtures"]) {
    await mkdir(join(root, dir));
    await writeFile(join(root, dir, "good.tsx"), stub);
  }
  await writeFile(join(root, "src", ".gitignore"), "!allowed.jsx\n");
  await writeFile(join(root, "src", "allowed.jsx"), stub);
  await writeFile(join(root, "src", "hidden.jsx"), stub);
  await writeFile(join(root, "src", "sample.test.tsx"), stub);
  await writeFile(join(root, "src", "malformed.tsx"), "function {");
  await writeFile(join(root, "src", "binary.js"), Buffer.from([0, 1]));
  await writeFile(join(root, "src", "large.js"), " ".repeat(101));
  const config = configSchema.parse({ maxFileBytes: 100 });
  const result = await scan(root, { config });
  expect(result.framework).toBe("react");
  expect(result.findings.map(({ file }) => file)).toEqual([
    "src/allowed.jsx",
    "src/good.tsx",
  ]);
  expect(result.statistics).toMatchObject({
    discovered: 5,
    scanned: 2,
    skipped: 3,
  });
  expect((await scan(join(root, "ignored"))).findings).toEqual([]);
  expect(
    (
      await scan(join(root, "src"), {
        exclude: ["**/good.tsx"],
        ruleIds: ["RC001"],
      })
    ).findings,
  ).toHaveLength(1);
});

test("symlinked source is ignored", async () => {
  await writeFile(join(root, "real.tsx"), stub);
  await symlink(join(root, "real.tsx"), join(root, "alias.tsx"), "file");
  expect((await scan(root)).findings.map(({ file }) => file)).toEqual([
    "real.tsx",
  ]);
  await expect(scan(join(root, "alias.tsx"))).rejects.toThrow(/symbolic links/);
});

test("bounded scanning, deduplication, and trusted rule options", async () => {
  await Promise.all(
    Array.from({ length: 120 }, (_, i) =>
      writeFile(join(root, `file-${i}.tsx`), stub),
    ),
  );
  const result = await scan(root, {
    ruleIds: ["LOCAL"],
    config: configSchema.parse({
      concurrency: 3,
      rules: { LOCAL: { level: "warn", options: { label: "observed" } } },
    }),
    customRules: [
      {
        id: "LOCAL",
        name: "Local rule",
        description: "Duplicates an observation",
        severity: "low",
        recommendation: "Review local evidence.",
        analyze({ options, visit, report }) {
          visit({
            Program({ node }) {
              report(node, String(options.label));
              report(node, String(options.label));
            },
          });
        },
      },
    ],
  });
  expect(result.findings).toHaveLength(120);
  expect(result.findings[0]).toMatchObject({
    severity: "medium",
    evidence: [{ message: "observed" }],
  });
});

test("reporters serialize and HTML escapes source paths", async () => {
  const result = await scan(root);
  result.diagnostics.push({
    file: "<script>alert(1)</script>",
    message: "parse failure",
  });
  expect(JSON.parse(json(result))).toEqual(result);
  expect(html(result)).toContain("&lt;script&gt;");
  expect(html(result)).not.toContain("<script>");
  expect(JSON.parse(sarif(result)).version).toBe("2.1.0");
});

test("CLI serializes stdout and sets exit codes for findings and errors", async () => {
  await writeFile(join(root, "app.tsx"), stub);
  expect(invoke("init").status).toBe(0);
  expect(invoke("init").status).toBe(2);
  expect(invoke("doctor").status).toBe(0);
  const report = invoke(
    "scan",
    ".",
    "--ci",
    "--format",
    "json",
    "--output",
    "reports",
  );
  expect(report.status).toBe(1);
  expect(JSON.parse(report.stdout).findings).toHaveLength(1);
  expect(
    await readFile(join(root, "reports", "realitycheck.json"), "utf8"),
  ).toBe(report.stdout);
  expect(invoke("scan", ".", "--rules", "UNKNOWN").status).toBe(2);
  expect(invoke("scan", ".", "--confidence", "invalid").status).toBe(2);
  expect(
    invoke("scan", ".", "--rules", "RC005", "--fail-on", "high").status,
  ).toBe(0);
  await writeFile(join(root, "realitycheck.config.json"), '{"concurrency":0}');
  expect(invoke("scan").status).toBe(2);
});

test("example apps produce five distinct detections and a clean comparison", () => {
  const run = (example: string) =>
    JSON.parse(
      execFileSync(
        process.execPath,
        [cli, "scan", resolve("examples", example), "--format", "json"],
        { encoding: "utf8" },
      ),
    );
  const broken = run("broken-react-app");
  const working = run("working-react-app");
  expect(broken.framework).toBe("react");
  expect(
    broken.findings.map((finding: { ruleId: string }) => finding.ruleId).sort(),
  ).toEqual(["RC001", "RC002", "RC005", "RC008", "RC010"]);
  expect(working.statistics.scanned).toBe(1);
  expect(working.findings).toEqual([]);
});

test("configured reports cannot escape the project via paths or symlinks", async () => {
  const config = join(root, "realitycheck.config.json");
  await writeFile(
    config,
    JSON.stringify({ report: { outputDir: "../outside" } }),
  );
  expect(invoke("scan", ".", "--output").status).toBe(2);

  await mkdir(join(root, "actual"));
  await symlink(join(root, "actual"), join(root, "reports"), "junction");
  await writeFile(config, JSON.stringify({ report: { outputDir: "reports" } }));
  expect(invoke("scan", ".", "--output").status).toBe(2);
});

test("a scan boundary limits parent lookup and refuses sibling targets", async () => {
  const allowed = join(root, "allowed");
  const child = join(allowed, "src");
  const sibling = join(root, "sibling");
  await mkdir(child, { recursive: true });
  await mkdir(sibling);
  await writeFile(join(root, "package.json"), '{"dependencies":{"react":"*"}}');
  await writeFile(join(child, "app.tsx"), stub);
  await writeFile(join(allowed, ".gitignore"), "src/app.tsx\n");
  await expect(scan(sibling, { boundary: allowed })).rejects.toThrow(
    /boundary/i,
  );
  const scoped = await scan(child, { boundary: allowed });
  expect(scoped.framework).toBe("vanilla");
  expect(scoped.statistics.discovered).toBe(0);
});

test("a Git root applies its ignore rules when scanning an explicit nested target", async () => {
  await mkdir(join(root, ".git"));
  await writeFile(join(root, ".git", "HEAD"), "ref: refs/heads/main\n");
  await writeFile(join(root, ".gitignore"), "src/generated/\n");
  const src = join(root, "src");
  const generated = join(src, "generated");
  await mkdir(generated, { recursive: true });
  await writeFile(join(src, "keep.tsx"), stub);
  const ignored = join(generated, "demo.tsx");
  await writeFile(ignored, stub);

  expect((await scan(join(src, "keep.tsx"))).findings).toEqual([
    expect.objectContaining({ ruleId: "RC001", file: "src/keep.tsx" }),
  ]);
  expect((await scan(ignored)).statistics).toMatchObject({
    discovered: 0,
    scanned: 0,
  });
});

test("malformed JSON config exits with a safe diagnostic", async () => {
  const config = join(root, "realitycheck.config.json");
  await writeFile(config, '{"token":"private-example-value"');
  const result = invoke("scan", ".", "--format", "json");
  expect(result.status).toBe(2);
  expect(result.stdout).toBe("");
  expect(result.stderr).toContain("expected valid JSON");
  expect(result.stderr).not.toContain("private-example-value");
});
