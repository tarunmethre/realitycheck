import { parentPort, workerData } from "node:worker_threads";
import { scan } from "@realitycheck/core";
import { severities } from "@realitycheck/shared";

try {
  let updated = 0;
  const report = await scan(workerData.target, {
    boundary: workerData.boundary,
    exclude: workerData.exclude,
    ruleIds: workerData.rules,
    onProgress(scanned, skipped) {
      if (Date.now() - updated < 100) return;
      updated = Date.now();
      parentPort.postMessage({
        detail: `${scanned} files analyzed · ${skipped} skipped`,
      });
    },
  });
  const minimum = severities.indexOf(workerData.severity);
  report.findings = report.findings.filter(
    (finding) => severities.indexOf(finding.severity) >= minimum,
  );
  parentPort.postMessage({ report });
} catch {
  parentPort.postMessage({
    error:
      "The scanner could not finish. Check the selected directory and its RealityCheck configuration.",
  });
}
