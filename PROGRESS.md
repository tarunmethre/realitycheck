# Progress

## Static analysis and dashboard

- The shared scanner, CLI, static rules RC001, RC002, RC005, RC008 and RC010, and five report formats remain available.
- The dashboard supports authorized static audits, real progress and cancellation, evidence and result filters, JSON imports, JSON and HTML exports, history and same-target scan comparison.
- The fixed Vitest registry executes internal unit and integration tests. A shared schema normalizes case statuses, timing and result metadata. Application contracts and RealityBench fixture results keep distinct evidence.
- The local Runtime verification page and CLI run isolated Chromium observations and validated YAML/JSON contracts. Explicit interaction opt-in is required for clicks, edits and downloads. Coverage includes DOM outcomes, reload and local storage persistence, downloads and read-only network observations.
- RealityBench executes ten static rule–fixture pairs. The local run classified five positives and five negatives correctly. This small set is a regression check.
- The agent skill passes the format validator and its helper produces a real scan. External agent-client invocation is unverified.
- The source checkout includes Git history, issue forms, workflow definitions, verified local documentation links and captured dashboard screenshots. Seven package archives passed a clean installation smoke test. Hosted CI and publication remain pending.

## Remaining scope

Expanded static rules, formal framework adapters, new-session persistence, separate retained browser artifacts and automatic runtime/static evidence linkage remain planned. RealityBench currently evaluates static rule fixtures. The dashboard intentionally omits audited-site screenshots, traces, source snippets generated from scan targets and raw network content. Network-writing and redirected application flows fall outside the current browser runner.

See [limitations](docs/limitations.md) and the [roadmap](ROADMAP.md).
