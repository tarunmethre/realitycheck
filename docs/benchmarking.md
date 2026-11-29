# RealityBench

Run `node packages/cli/dist/index.js benchmark` after building. It evaluates the same 20 labeled cases used by the dashboard, with one positive and one negative case per rule in each difficulty group.

Each fixture defines the rule, source, expected outcome, framework and rationale. Positive cases also identify the expected source line. A positive counts as detected when the target rule emits a finding on that line. A negative counts as a false positive if the rule emits anywhere in the fixture. Findings at other lines in positive cases are tracked separately as `offTargetCount`. Repeated findings on the same line do not increase the score.

- **Precision** is TP / (TP + FP). **Recall** is TP / (TP + FN). **F1** is 2TP / (2TP + FP + FN).
- **Group results** show counts and metrics by rule, fixture difficulty, and framework classification.
- **Duration** covers parsing and rule execution in the benchmark. Peak RSS describes the Node process lifetime, including startup, and is measured in KiB.

These are curated regression fixtures with known labels. The advanced cases exercise realistic code paths within single files. No held-out suite, independently labeled corpus, cross-file accuracy claim, or comparison with other tools is included. See the [engineering quality report](../QUALITY_REPORT.md) for the before-and-after results on the same corpus.
