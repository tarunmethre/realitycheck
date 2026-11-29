import type { Reporter, ScanResult } from "@realitycheck/shared";

const clean = (value: string) => value.replace(/[\p{Cc}\p{Cf}]/gu, " ");
const location = (finding: ScanResult["findings"][number]) =>
  [finding.file, finding.line, finding.column]
    .filter((part) => part !== undefined)
    .join(":");

export const terminal: Reporter = (result) => {
  const counts = { confirmed: 0, suspected: 0, unverified: 0, verified: 0 };
  for (const finding of result.findings) counts[finding.status]++;
  return (
    [
      "REALITYCHECK",
      "Beyond code. Verify functionality.",
      "",
      `Framework: ${result.framework}`,
      `Files scanned: ${result.statistics.scanned}`,
      "",
      ...result.findings.flatMap((finding) => [
        `[${finding.severity.toUpperCase()}] ${finding.ruleId} ${finding.title} (${finding.status}, ${finding.confidence} confidence)`,
        clean(location(finding)),
        ...finding.evidence.map((evidence) => `  ${clean(evidence.message)}`),
        `  Fix: ${clean(finding.recommendation)}`,
        "",
      ]),
      ...result.diagnostics.map(
        ({ file, message }) => `Skipped ${clean(file)}: ${clean(message)}`,
      ),
      `Confirmed findings: ${counts.confirmed}`,
      `Suspected defects: ${counts.suspected}`,
      `Unverified findings: ${counts.unverified}`,
    ].join("\n") + "\n"
  );
};

export const json: Reporter = (result) =>
  JSON.stringify(result, null, 2) + "\n";

export const sarif: Reporter = (result) =>
  JSON.stringify(
    {
      version: "2.1.0",
      $schema: "https://json.schemastore.org/sarif-2.1.0.json",
      runs: [
        {
          tool: {
            driver: {
              name: "RealityCheck",
              rules: [
                ...new Map(
                  result.findings.map((finding) => [
                    finding.ruleId,
                    {
                      id: finding.ruleId,
                      shortDescription: { text: finding.title },
                      fullDescription: { text: finding.description },
                      help: { text: finding.recommendation },
                    },
                  ]),
                ).values(),
              ],
            },
          },
          results: result.findings.map((finding) => ({
            ruleId: finding.ruleId,
            level: ["critical", "high"].includes(finding.severity)
              ? "error"
              : finding.severity === "medium"
                ? "warning"
                : "note",
            message: {
              text: finding.evidence.map(({ message }) => message).join("\n"),
            },
            properties: {
              confidence: finding.confidence,
              status: finding.status,
            },
            locations: finding.file
              ? [
                  {
                    physicalLocation: {
                      artifactLocation: {
                        uri: finding.file
                          .split("/")
                          .map(encodeURIComponent)
                          .join("/"),
                      },
                      region: finding.line
                        ? {
                            startLine: finding.line,
                            startColumn: finding.column,
                          }
                        : undefined,
                    },
                  },
                ]
              : undefined,
          })),
        },
      ],
    },
    null,
    2,
  ) + "\n";

function escapeHtml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ]!,
  );
}

export const html: Reporter = (result) => {
  const findings = result.findings
    .map(
      (finding) =>
        `<article><h2>${escapeHtml(finding.ruleId + " " + finding.title)}</h2><p>${escapeHtml(finding.severity + " · " + finding.status + " · " + finding.confidence + " confidence")}</p><code>${escapeHtml(location(finding))}</code><ul>${finding.evidence.map(({ message }) => `<li>${escapeHtml(message)}</li>`).join("")}</ul><p>${escapeHtml(finding.recommendation)}</p></article>`,
    )
    .join("");
  const diagnostics = result.diagnostics
    .map(({ file, message }) => `<li>${escapeHtml(file + ": " + message)}</li>`)
    .join("");
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>RealityCheck report</title><style>:root{color-scheme:light dark;font:16px system-ui}body{max-width:68rem;margin:3rem auto;padding:0 1rem}article{border:1px solid gray;border-radius:.5rem;padding:1rem;margin:1rem 0;overflow-wrap:anywhere}h2{margin-top:0;font-size:1.15rem}</style><main><h1>RealityCheck</h1><p>${result.statistics.scanned} files scanned · ${result.findings.length} findings · ${escapeHtml(result.framework)}</p>${findings || "<p>No findings matched this scan.</p>"}${diagnostics ? `<h2>Skipped files</h2><ul>${diagnostics}</ul>` : ""}</main></html>\n`;
};

const escapeMarkdown = (value: string) =>
  clean(value)
    .replace(/[&<>"']/g, (c) => escapeHtml(c))
    .replace(/[\\`*_{}\[\]()#+.!|~-]/g, "\\$&");
export const markdown: Reporter = (result) =>
  [
    "# RealityCheck",
    "",
    `Files scanned: ${result.statistics.scanned}`,
    "",
    ...result.findings.flatMap((finding) => [
      `## ${escapeMarkdown(finding.ruleId + " " + finding.title)}`,
      "",
      `- Severity: ${finding.severity}`,
      `- Status: ${finding.status}`,
      `- Confidence: ${finding.confidence}`,
      `- Location: ${escapeMarkdown(location(finding))}`,
      ...finding.evidence.map(
        ({ message }) => `- Evidence: ${escapeMarkdown(message)}`,
      ),
      `- Fix: ${escapeMarkdown(finding.recommendation)}`,
      "",
    ]),
    ...result.diagnostics.map(
      ({ file, message }) =>
        `- Skipped ${escapeMarkdown(file)}: ${escapeMarkdown(message)}`,
    ),
  ].join("\n") + "\n";

export const reporters = {
  terminal,
  json,
  sarif,
  html,
  markdown,
} satisfies Record<string, Reporter>;
