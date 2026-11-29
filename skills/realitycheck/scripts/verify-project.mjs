#!/usr/bin/env node
import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { parseArgs } from "node:util";

try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { cli: { type: "string" }, "fail-on": { type: "string" } },
  });
  if (positionals.length !== 1) {
    throw new Error(
      "Usage: node verify-project.mjs <project> [--cli <built-cli.js>] [--fail-on high]",
    );
  }
  const args = ["scan", resolve(positionals[0]), "--format", "json"];
  if (values["fail-on"]) args.push("--fail-on", values["fail-on"]);
  const child = values.cli
    ? spawn(process.execPath, [resolve(values.cli), ...args], {
        stdio: "inherit",
      })
    : process.platform === "win32"
      ? (() => {
          throw new Error(
            "On Windows pass --cli with the built JavaScript entry point.",
          );
        })()
      : spawn("realitycheck", args, { stdio: "inherit" });
  process.exitCode = await new Promise((done) => {
    child.once("error", () => {
      process.stderr.write(
        "RealityCheck could not start. Pass --cli with a built checkout.\n",
      );
      done(2);
    });
    child.once("exit", (code) => done(code ?? 2));
  });
} catch (error) {
  process.stderr.write(error.message + "\n");
  process.exitCode = 2;
}
