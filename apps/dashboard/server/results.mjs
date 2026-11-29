import { relative, sep } from "node:path";

export const suites = {
  unit: "tests/unit",
  integration: "tests/integration",
};

function redact(value) {
  return String(value ?? "")
    .replace(/\x1b\[[0-9;]*[A-Za-z]/g, "")
    .replace(
      /(?:bearer\s+|(?:token|password|api[_-]?key|authorization|cookie)\s*[:=]\s*)[^\s,;]+/gi,
      "[redacted]",
    )
    .slice(0, 3000);
}

export function normalizeResults(raw, root, metadata, exitCode) {
  const cases = raw.testResults.flatMap((file) => {
    const source = relative(root, file.name).split(sep).join("/");
    const suite = source.startsWith("tests/unit/") ? "Unit" : "Integration";
    return file.assertionResults.map((assertion) => {
      const status =
        assertion.status === "passed"
          ? "passed"
          : assertion.status === "failed"
            ? "failed"
            : ["pending", "skipped", "todo", "disabled"].includes(
                  assertion.status,
                )
              ? "skipped"
              : "unverified";
      const error = (assertion.failureMessages ?? [])
        .map(redact)
        .join("\n")
        .slice(0, 6000);
      return {
        name: assertion.fullName,
        file: source,
        suite,
        status:
          status === "failed" &&
          /test timed out|timeout of \d+ms exceeded/i.test(error)
            ? "timed-out"
            : status,
        duration:
          typeof assertion.duration === "number" ? assertion.duration : null,
        rule: /\bRC\d{3}\b/.exec(assertion.fullName)?.[0] ?? null,
        error,
      };
    });
  });
  return {
    ...metadata,
    category: "internal",
    cases,
    success:
      raw.success === true &&
      exitCode === 0 &&
      cases.every(
        ({ status }) => status !== "failed" && status !== "timed-out",
      ),
  };
}
