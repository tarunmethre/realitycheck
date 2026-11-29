#!/usr/bin/env node
import { Command, CommanderError, Option } from "commander";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { lstat, mkdir, readFile, realpath, writeFile } from "node:fs/promises";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import {
  findProjectRoot,
  loadConfig,
  runBenchmark,
  scan,
} from "@realitycheck/core";
import { reporters } from "@realitycheck/reporter";
import { rules } from "@realitycheck/rules";
import { confidences, severities } from "@realitycheck/shared";
import type { Confidence, Severity } from "@realitycheck/shared";

const manifest = JSON.parse(
  await readFile(new URL("../package.json", import.meta.url), "utf8"),
) as { version: string };
const program = new Command()
  .name("realitycheck")
  .description("Beyond code. Verify functionality.")
  .version(manifest.version)
  .option("--no-color", "use plain output (the default)")
  .exitOverride();

program
  .command("init")
  .description("Create a default configuration in the working directory")
  .action(async () => {
    await writeFile(
      "realitycheck.config.json",
      JSON.stringify(
        {
          framework: "auto",
          include: [],
          exclude: [],
          rules: {},
          report: { format: "terminal" },
        },
        null,
        2,
      ) + "\n",
      { flag: "wx" },
    );
    process.stdout.write("Created realitycheck.config.json\n");
  });

interface ScanFlags {
  format?: keyof typeof reporters;
  severity?: Severity;
  confidence?: Confidence;
  rules?: string;
  exclude: string[];
  output?: string | true;
  ci?: boolean;
  failOn?: Severity;
  includeTests?: boolean;
}

program
  .command("scan [target]")
  .description("Analyze a file or directory without executing its source")
  .addOption(
    new Option("--format <format>", "report format").choices(
      Object.keys(reporters),
    ),
  )
  .addOption(
    new Option("--severity <severity>", "minimum reported severity").choices([
      ...severities,
    ]),
  )
  .addOption(
    new Option(
      "--confidence <confidence>",
      "minimum reported confidence",
    ).choices([...confidences]),
  )
  .option("--rules <ids>", "comma-separated rule IDs")
  .option(
    "--exclude <glob>",
    "append a project-relative exclusion (repeatable)",
    (value: string, all: string[]) => [...all, value],
    [],
  )
  .option("--include-tests", "include test files and fixtures")
  .option("--output [directory]", "save the report in this directory")
  .option("--ci", "default to a high failure threshold")
  .addOption(
    new Option(
      "--fail-on <severity>",
      "fail when an emitted finding meets this severity",
    ).choices([...severities]),
  )
  .action(async (target: string | undefined, flags: ScanFlags) => {
    const absolute = resolve(target ?? ".");
    const info = await lstat(absolute);
    if ((await realpath(absolute)) !== absolute)
      throw new Error(
        "The scan target must be reached without symbolic links.",
      );
    const root = await findProjectRoot(
      info.isDirectory() ? absolute : resolve(absolute, ".."),
    );
    const config = await loadConfig(root);
    if (flags.includeTests) config.includeTests = true;
    const result = await scan(absolute, {
      config,
      exclude: flags.exclude,
      ...(flags.rules === undefined
        ? {}
        : { ruleIds: flags.rules.split(",").map((id) => id.trim()) }),
    });
    const minSeverity = flags.severity ? severities.indexOf(flags.severity) : 0;
    const minConfidence = flags.confidence
      ? confidences.indexOf(flags.confidence)
      : 0;
    result.findings = result.findings.filter(
      (finding) =>
        severities.indexOf(finding.severity) >= minSeverity &&
        confidences.indexOf(finding.confidence) >= minConfidence,
    );
    const format = flags.format ?? config.report.format;
    const report = reporters[format](result);
    const output =
      typeof flags.output === "string"
        ? resolve(flags.output)
        : flags.output
          ? resolve(root, config.report.outputDir ?? "realitycheck-reports")
          : undefined;
    if (output) {
      if (flags.output === true) {
        const path = relative(root, output);
        if (isAbsolute(path) || path === ".." || path.startsWith(".." + sep)) {
          throw new Error(
            "The configured report directory must stay inside the project.",
          );
        }
        let parent = root;
        for (const part of path.split(sep).filter(Boolean)) {
          parent = join(parent, part);
          try {
            await mkdir(parent);
          } catch (error) {
            if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
          }
          if (!(await lstat(parent)).isDirectory()) {
            throw new Error(
              "The configured report directory must be reached without symbolic links.",
            );
          }
        }
      } else {
        await mkdir(output, { recursive: true });
      }
      const extension = {
        terminal: "txt",
        markdown: "md",
        json: "json",
        sarif: "sarif",
        html: "html",
      }[format];
      const file = join(output, `realitycheck.${extension}`);
      await writeFile(file, report, { flag: "wx" });
      process.stderr.write(`Saved ${file.replace(/[\p{Cc}\p{Cf}]/gu, " ")}\n`);
    }
    process.stdout.write(report);
    const threshold = flags.failOn ?? (flags.ci ? "high" : undefined);
    if (
      threshold &&
      result.findings.some(
        (finding) =>
          severities.indexOf(finding.severity) >= severities.indexOf(threshold),
      )
    ) {
      process.exitCode = 1;
    }
  });

program
  .command("rules")
  .description("List installed rules")
  .action(() => {
    for (const rule of rules)
      process.stdout.write(`${rule.id}  ${rule.name}\n`);
  });

program
  .command("explain <id>")
  .description("Show evidence criteria and remediation for a rule")
  .action((id: string) => {
    const rule = rules.find((entry) => entry.id === id.toUpperCase());
    if (!rule) throw new Error(`Unknown rule: ${id}`);
    process.stdout.write(
      `${rule.id} ${rule.name} (${rule.severity})\n${rule.description}\n${rule.recommendation}\n`,
    );
  });

program
  .command("doctor")
  .description("Validate the local configuration")
  .action(async () => {
    const root = await findProjectRoot(process.cwd());
    const config = await loadConfig(root);
    for (const id of Object.keys(config.rules)) {
      if (!rules.some((rule) => rule.id === id))
        throw new Error(`Unknown rule: ${id}`);
    }
    process.stdout.write(
      `Node ${process.versions.node}\nConfiguration valid\nLoaded ${rules.length} built-in rules\n`,
    );
  });

program
  .command("benchmark")
  .description("Measure the built-in static rule fixtures")
  .action(() => {
    process.stdout.write(JSON.stringify(runBenchmark(), null, 2) + "\n");
  });

program
  .command("dashboard")
  .description(
    "Start the loopback reporting interface from a built source checkout",
  )
  .option("--root <directory>", "authorize this scan directory")
  .option("--port <port>", "local server port")
  .action(async (flags: { root?: string; port?: string }) => {
    const entry = fileURLToPath(
      new URL("../../../apps/dashboard/server/index.mjs", import.meta.url),
    );
    if (
      !(await lstat(entry).then(
        (info) => info.isFile(),
        () => false,
      ))
    ) {
      throw new Error(
        "Dashboard files are unavailable. Build the RealityCheck source workspace or use the static reporting commands.",
      );
    }
    const args = [entry];
    if (flags.root) args.push("--root", flags.root);
    if (flags.port) args.push("--port", flags.port);
    await new Promise<void>((resolve, reject) => {
      const child = spawn(process.execPath, args, { stdio: "inherit" });
      child.once("error", reject);
      child.once("exit", (code, signal) => {
        if (code === 0 || signal === "SIGINT" || signal === "SIGTERM")
          resolve();
        else
          reject(
            new Error("The dashboard stopped. Check the server message above."),
          );
      });
    });
  });

program
  .command("audit <url>")
  .description("Passively observe a loopback application in Chromium")
  .action(async (url: string) => {
    const { auditUrl } = await import("@realitycheck/runtime");
    process.stdout.write(JSON.stringify(await auditUrl(url), null, 2) + "\n");
  });

program
  .command("verify <contract>")
  .description("Run a YAML or JSON contract against a loopback application")
  .option("--allow-interactions", "authorize configured browser interactions")
  .action(async (file: string, flags: { allowInteractions?: boolean }) => {
    const { parseContract, verifyContract } =
      await import("@realitycheck/runtime");
    const result = await verifyContract(
      parseContract(await readFile(file, "utf8")),
      flags,
    );
    process.stdout.write(JSON.stringify(result, null, 2) + "\n");
    if (result.status === "failed") process.exitCode = 1;
  });

try {
  await program.parseAsync();
} catch (error) {
  if (error instanceof CommanderError) {
    process.exitCode = [
      "commander.helpDisplayed",
      "commander.version",
      "commander.help",
    ].includes(error.code)
      ? 0
      : 2;
  } else {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(
      `RealityCheck: ${message.replace(/[\p{Cc}\p{Cf}]/gu, " ")}\n`,
    );
    process.exitCode = 2;
  }
}
