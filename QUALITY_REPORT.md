# Engineering quality report

Baseline commit `0482131`. This milestone addresses confirmed correctness issues in symbol resolution, scoped scanning, runtime classification and dashboard test results. See the [engineering audit](ENGINEERING_AUDIT.md) for locations, causes and regression requirements.

## Measured results

| Metric                                                        |      Before |       After |
| ------------------------------------------------------------- | ----------: | ----------: |
| Passing Vitest tests                                          |          23 |          35 |
| Passing Chromium tests                                        |           6 |           9 |
| Failing tests in each revision's own suite                    |           0 |           0 |
| Newly added regressions failing when run against the baseline |          10 |           0 |
| Line coverage for critical compiled analysis modules          |      89.20% |      91.90% |
| Branch coverage for the same modules                          |      79.41% |      82.96% |
| Function coverage for the same modules                        |      98.18% |      98.48% |
| Mutation score                                                | Unavailable | Unavailable |
| Built-in benchmark cases                                      |          10 |          20 |
| Comparison benchmark cases, fixed corpus                      |          20 |          20 |
| Precision, fixed corpus                                       |      88.89% |        100% |
| Recall, fixed corpus                                          |      80.00% |        100% |
| F1, fixed corpus                                              |      84.21% |        100% |
| True positives / true negatives, fixed corpus                 |       8 / 9 |     10 / 10 |
| False positives / false negatives, fixed corpus               |       1 / 2 |       0 / 0 |
| Median scan time on the same 25-file checkout, five runs      |      235 ms |      207 ms |
| Confirmed source findings in the self-audit                   |           2 |           2 |

The two confirmed findings are the empty callback and implementation stub in the deliberately broken React example. The three suspected findings in that example were also reviewed. The scan skipped no eligible files and emitted no findings outside the intentionally broken example.

The comparison uses the new fixture set at both revisions without relabeling. The fixtures were written during development and are not held out. The timing records one local Linux run on Node.js 22.23.1. No performance improvement is inferred from this small sample. The latest benchmark recorded a process-lifetime peak RSS of 101,056 KiB.

Coverage is collected by Vitest's V8 provider for the emitted scanner, parser, rules and benchmark modules. It does not measure the dashboard, runtime/browser coverage, or subprocess execution. The production dependency audit returned zero advisories at execution time. CI collects the JSON summary and enforces 89% line and 79% branch floors based on the measured baseline. The local aggregate clears the 90% line goal. The 85% branch and mutation score goals remain open. [Vitest coverage documentation](https://vitest.dev/guide/coverage)

The first hosted PR check passed all 33 tests but measured 88.78% line coverage. Two additional regressions cover Git-root ignore handling and the CLI diagnostic for malformed JSON configuration. The coverage floor was retained. [Initial hosted CI run](https://github.com/tarunmethre/realitycheck/actions/runs/46284767763)

## Changes and regression evidence

- The parser follows bounded, immutable lexical aliases, including transparent TypeScript wrappers, while unresolved or forward references are left alone. RC001 checks the effective JSX handler and excludes parameters that can execute behavior before the empty body.
- Programmatic scans enforce their authorized boundary and apply its ignore rules even without project markers. The dashboard keeps its independent target validation.
- Browser verification distinguishes observed bad downloads and absent outcomes from action timeouts. Navigation invalidates persistence evidence from an earlier page. Tests ran in isolated Chromium instances against local fixtures.
- The dashboard considers both the Vitest report and the exit code before reporting success. Shared validation now governs both dashboard report imports and persisted audit records.
- Strict optional-property, return and switch checks pass for all workspace builds. Seven npm package archives were installed in an isolated consumer and the packaged scanner and benchmark ran successfully.
- RealityBench now reports stable fixture IDs, required source-line matches, off-target detections, by-rule and by-group scores, and process RSS. CI treats off-target detections as failures.

## Reproduce

From the checkout on the pinned pnpm version, run:

```sh
npm run setup
pnpm typecheck
pnpm lint
pnpm format:check
pnpm docs:check
pnpm audit --prod --audit-level high
pnpm exec vitest run --coverage
pnpm exec playwright install chromium
pnpm test:e2e
pnpm package:check
node packages/cli/dist/index.js benchmark > /tmp/realitycheck-benchmark.json
node packages/cli/dist/index.js scan . --format json
```

In restricted environments, supply writable caches with `npm_config_cache`, `pnpm_config_store_dir`, `pnpm_config_cache_dir` and `PLAYWRIGHT_BROWSERS_PATH` as needed. The first local setup attempt used a sandboxed read-only npm cache and failed. The isolated cache retry completed.

For the benchmark comparison, build the baseline in a temporary checkout and evaluate each fixture from the new report with the baseline parser and target rule:

```sh
baseline="$(mktemp -d)"
git archive 0482131 | tar -x -C "$baseline"
(cd "$baseline" && pnpm install --frozen-lockfile && pnpm --filter @realitycheck/cli... build)
(cd "$baseline" && node --input-type=module <<'JS'
import { readFileSync } from "node:fs";
import { parseSource } from "./packages/parser/dist/index.js";
import { rules, runRule } from "./packages/rules/dist/index.js";
const { cases } = JSON.parse(readFileSync("/tmp/realitycheck-benchmark.json", "utf8"));
const scores = { tp: 0, tn: 0, fp: 0, fn: 0 };
for (const fixture of cases) {
  const { id, source, framework, expected, expectedLine } = fixture;
  const rule = rules.find((candidate) => candidate.id === id);
  const file = framework === "react" ? "fixture.tsx" : "fixture.ts";
  const matches = runRule(rule, { source, file, framework, options: {} }, parseSource(source, file));
  const detected = expected ? matches.some(({ line }) => line === expectedLine) : matches.length > 0;
  scores[expected ? (detected ? "tp" : "fn") : (detected ? "fp" : "tn")]++;
}
const { tp, fp, fn } = scores;
console.log({ ...scores, precision: tp / (tp + fp), recall: tp / (tp + fn), f1: 2 * tp / (2 * tp + fp + fn) });
JS
)
```

For baseline coverage, copy the current `vitest.config.ts` to the baseline checkout, add the pinned `@vitest/coverage-v8@4.1.12` dev provider, and run `pnpm exec vitest run --coverage`. For matched-target timings, run both CLI builds five times on the current checkout with `scan <checkout> --format json` and take the median of `statistics.durationMs`.

## Release assessment and remaining work

The branch is ready for review. Production readiness requires additional evidence. This milestone does not ship cross-file or package symbol resolution, generalized control/data flow, new detection rules, or Express/Next.js route verification. Follow-up work includes realistic multi-file and held-out benchmark corpora, the 200-case target, property and mutation testing, critical coverage gaps, browser cancellation and trace lifecycle improvements, quality metrics in the dashboard, and OS-matrix verification. Existing Dependabot major upgrades were not merged. Browser verification remains restricted to authorized loopback targets.

## Pull request summary

Fix false confirmations and missed alias handlers, preserve browser evidence classifications across failures, enforce scan bounds, and verify dashboard test success against process outcomes. Add focused regressions, strict compiler checks, location-sensitive benchmark scoring, and a measured CI coverage baseline. No public repository settings or remote branches changed during this milestone.
