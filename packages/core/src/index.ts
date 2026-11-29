import { constants } from "node:fs";
import { lstat, open, readdir, realpath } from "node:fs/promises";
import {
  basename,
  dirname,
  extname,
  join,
  relative,
  isAbsolute,
  resolve,
  sep,
} from "node:path";
import { performance } from "node:perf_hooks";
import ignore from "ignore";
import type { Ignore } from "ignore";
import picomatch from "picomatch";
import { parseSource } from "@realitycheck/parser";
import { rules as builtins, runRule } from "@realitycheck/rules";
import type { DetectionRule } from "@realitycheck/rules";
import { configSchema } from "@realitycheck/shared";
import type {
  Framework,
  RealityCheckConfig,
  ScanResult,
} from "@realitycheck/shared";

const configName = "realitycheck.config.json";
const extensions = new Set([".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs"]);
const generated = new Set([
  "node_modules",
  ".git",
  ".next",
  ".nuxt",
  ".output",
  ".cache",
  "dist",
  "build",
  "coverage",
  "vendor",
  "out",
]);
const tests = new Set([
  "test",
  "tests",
  "__tests__",
  "fixtures",
  "__fixtures__",
  "__mocks__",
]);
const portable = (path: string) => path.split(sep).join("/");

async function readLocal(
  file: string,
  maxBytes: number,
): Promise<string | undefined> {
  const entry = await lstat(file).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== "ENOENT") throw error;
  });
  if (!entry?.isFile() || entry.size > maxBytes) return undefined;
  const handle = await open(
    file,
    constants.O_RDONLY |
      (constants.O_NOFOLLOW ?? 0) |
      (constants.O_NONBLOCK ?? 0),
  );
  try {
    if (!(await handle.stat()).isFile()) return undefined;
    const buffer = Buffer.alloc(Math.min(entry.size, maxBytes) + 1);
    let total = 0;
    while (total < buffer.length) {
      const { bytesRead } = await handle.read(
        buffer,
        total,
        buffer.length - total,
        total,
      );
      if (!bytesRead) break;
      total += bytesRead;
    }
    const bytes = buffer.subarray(0, total);
    if (total < buffer.length && !bytes.includes(0))
      return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } finally {
    await handle.close();
  }
  return undefined;
}

export async function findProjectRoot(
  start: string,
  boundary?: string,
): Promise<string> {
  const initial = resolve(start);
  const limit = boundary === undefined ? undefined : resolve(boundary);
  if (limit !== undefined) {
    const path = relative(limit, initial);
    if (path === ".." || path.startsWith(".." + sep) || isAbsolute(path))
      throw new Error("The scan target is outside its boundary.");
  }
  let current = initial;
  for (;;) {
    for (const marker of [configName, ".git", "package.json"]) {
      const exists = await lstat(join(current, marker)).catch(
        (error: NodeJS.ErrnoException) => {
          if (error.code !== "ENOENT") throw error;
        },
      );
      if (exists?.isFile()) return current;
      if (marker === ".git" && exists?.isDirectory()) {
        const head = await lstat(join(current, ".git", "HEAD")).catch(
          (error: NodeJS.ErrnoException) => {
            if (error.code !== "ENOENT") throw error;
          },
        );
        if (head?.isFile()) return current;
      }
    }
    const parent = dirname(current);
    if (current === limit) return limit;
    if (parent === current) return initial;
    current = parent;
  }
}

export async function loadConfig(root: string): Promise<RealityCheckConfig> {
  const file = join(root, configName);
  const source = await readLocal(file, 1_000_000);
  if (
    source === undefined &&
    (await lstat(file).then(
      () => true,
      (error: NodeJS.ErrnoException) => {
        if (error.code !== "ENOENT") throw error;
        return false;
      },
    ))
  )
    throw new Error(
      `${configName} must be a readable UTF-8 regular file under 1 MB.`,
    );
  try {
    return configSchema.parse(source === undefined ? {} : JSON.parse(source));
  } catch (error) {
    if (error instanceof SyntaxError)
      throw new Error(`Invalid ${configName}: expected valid JSON.`);
    throw new Error(
      `Invalid ${configName}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

async function detectFramework(root: string): Promise<Framework> {
  try {
    const source = await readLocal(join(root, "package.json"), 1_000_000);
    if (!source) return "vanilla";
    const manifest = JSON.parse(source);
    const dependencies = {
      ...manifest.dependencies,
      ...manifest.devDependencies,
    };
    if (Object.hasOwn(dependencies, "next")) return "next";
    if (Object.hasOwn(dependencies, "react")) return "react";
    if (Object.hasOwn(dependencies, "express")) return "express";
  } catch {
    return "vanilla";
  }
  return "vanilla";
}

interface IgnoreScope {
  directory: string;
  matcher: Ignore;
}

async function scopesAt(
  directory: string,
  scopes: IgnoreScope[],
): Promise<IgnoreScope[]> {
  const source = await readLocal(join(directory, ".gitignore"), 1_000_000);
  return source
    ? [...scopes, { directory, matcher: ignore().add(source) }]
    : scopes;
}

function ignored(file: string, directory: boolean, scopes: IgnoreScope[]) {
  let excluded = false;
  for (const scope of scopes) {
    const result = scope.matcher.test(
      portable(relative(scope.directory, file)) + (directory ? "/" : ""),
    );
    if (result.ignored) excluded = true;
    if (result.unignored) excluded = false;
  }
  return excluded;
}

async function* discover(
  target: string,
  root: string,
  config: RealityCheckConfig,
): AsyncGenerator<string> {
  const included = config.include.length
    ? picomatch(config.include, { dot: true })
    : () => true;
  const excluded = config.exclude.length
    ? picomatch(config.exclude, { dot: true })
    : () => false;

  async function* walk(
    path: string,
    directory: boolean,
    scopes: IgnoreScope[],
  ): AsyncGenerator<string> {
    const file = portable(relative(root, path));
    const name = basename(path);
    if (
      file &&
      (generated.has(name) ||
        excluded(file) ||
        (directory && excluded(file + "/")) ||
        ignored(path, directory, scopes))
    )
      return;
    const optedIn = config.include.length > 0;
    if (
      !config.includeTests &&
      !optedIn &&
      (directory ? tests.has(name) : /\.(?:spec|test)\.[^.]+$/.test(name))
    )
      return;
    if (directory) {
      const nestedScopes = await scopesAt(path, scopes);
      for (const entry of await readdir(path, { withFileTypes: true })) {
        if (entry.isDirectory() || entry.isFile())
          yield* walk(
            join(path, entry.name),
            entry.isDirectory(),
            nestedScopes,
          );
      }
    } else if (extensions.has(extname(path)) && included(file)) {
      yield path;
    }
  }

  let scopes: IgnoreScope[] = [];
  let directory = root;
  const ancestors = portable(relative(root, target)).split("/").slice(0, -1);
  for (const ancestor of ancestors) {
    scopes = await scopesAt(directory, scopes);
    directory = join(directory, ancestor);
    const name = basename(directory);
    const file = portable(relative(root, directory));
    if (
      generated.has(name) ||
      excluded(file) ||
      excluded(file + "/") ||
      ignored(directory, true, scopes) ||
      (!config.includeTests && !config.include.length && tests.has(name))
    )
      return;
  }
  if (target !== root) scopes = await scopesAt(directory, scopes);
  yield* walk(target, (await lstat(target)).isDirectory(), scopes);
}

export interface ScanOptions {
  config?: RealityCheckConfig;
  exclude?: string[];
  ruleIds?: string[];
  customRules?: readonly DetectionRule[];
  boundary?: string;
  onProgress?: (scanned: number, skipped: number) => void;
}

export async function scan(
  input: string,
  options: ScanOptions = {},
): Promise<ScanResult> {
  const start = performance.now();
  const target = resolve(input);
  const targetInfo = await lstat(target);
  if (
    (!targetInfo.isFile() && !targetInfo.isDirectory()) ||
    (await realpath(target)) !== target
  ) {
    throw new Error(
      "The scan target must be a regular file or directory reached without symbolic links.",
    );
  }
  const root = await findProjectRoot(
    targetInfo.isDirectory() ? target : dirname(target),
    options.boundary,
  );
  const config = configSchema.parse(options.config ?? (await loadConfig(root)));
  config.exclude.push(...(options.exclude ?? []));
  const framework =
    config.framework === "auto"
      ? await detectFramework(root)
      : config.framework;
  const registered = new Map<string, DetectionRule>();
  for (const rule of [...builtins, ...(options.customRules ?? [])]) {
    if (registered.has(rule.id)) throw new Error(`Duplicate rule: ${rule.id}`);
    registered.set(rule.id, rule);
  }
  for (const id of [...Object.keys(config.rules), ...(options.ruleIds ?? [])]) {
    if (!registered.has(id)) throw new Error(`Unknown rule: ${id}`);
  }
  const selected = [...registered.values()].filter(
    (rule) =>
      (!options.ruleIds || options.ruleIds.includes(rule.id)) &&
      (!rule.frameworks || rule.frameworks.includes(framework)),
  );
  const result: ScanResult = {
    schemaVersion: 1,
    framework,
    findings: [],
    diagnostics: [],
    statistics: {
      discovered: 0,
      scanned: 0,
      skipped: 0,
      durationMs: 0,
      ruleExecutions: 0,
    },
  };

  async function analyze(path: string) {
    const file = portable(relative(root, path));
    let source: string | undefined;
    let ast: ReturnType<typeof parseSource>;
    try {
      source = await readLocal(path, config.maxFileBytes);
      if (source === undefined)
        throw new Error(
          "File exceeds the size limit, contains binary data, or is no longer a regular file.",
        );
      ast = parseSource(source, file);
    } catch (error) {
      result.statistics.skipped++;
      // Parser errors can quote application data. Keep the location and error class.
      const location = (error as { loc?: { line: number; column: number } })
        ?.loc;
      result.diagnostics.push({
        file,
        message: location
          ? `Syntax error at ${location.line}:${location.column + 1}`
          : "Unable to read or parse this source file within configured limits.",
      });
      return;
    }

    result.statistics.scanned++;
    for (const rule of selected) {
      const setting = config.rules[rule.id];
      const level = typeof setting === "string" ? setting : setting?.level;
      if (level === "off") continue;
      const severity =
        level === "error"
          ? "high"
          : level === "warn"
            ? "medium"
            : rule.severity;
      result.statistics.ruleExecutions =
        (result.statistics.ruleExecutions ?? 0) + 1;
      result.findings.push(
        ...runRule(
          rule,
          {
            file,
            framework,
            source,
            options: typeof setting === "object" ? setting.options : {},
          },
          ast,
          severity,
        ),
      );
    }
  }

  let batch: Promise<void>[] = [];
  for await (const path of discover(target, root, config)) {
    result.statistics.discovered++;
    batch.push(analyze(path));
    if (batch.length === config.concurrency) {
      await Promise.all(batch);
      options.onProgress?.(
        result.statistics.scanned,
        result.statistics.skipped,
      );
      batch = [];
    }
  }
  await Promise.all(batch);
  options.onProgress?.(result.statistics.scanned, result.statistics.skipped);
  result.findings = [
    ...new Map(
      result.findings.map((finding) => [finding.id, finding]),
    ).values(),
  ].sort(
    (a, b) =>
      (a.file ?? "").localeCompare(b.file ?? "") ||
      (a.line ?? 0) - (b.line ?? 0) ||
      (a.column ?? 0) - (b.column ?? 0) ||
      a.ruleId.localeCompare(b.ruleId),
  );
  result.diagnostics.sort((a, b) => a.file.localeCompare(b.file));
  result.statistics.durationMs = Math.round(performance.now() - start);
  return result;
}

export { runBenchmark } from "./benchmark.js";
