# RealityBench

`node packages/cli/dist/index.js benchmark` runs the same labeled fixtures used by the dashboard. Each case is a rule–source pair with a binary ground-truth label. Detection means the targeted production rule emitted at least one finding. Both positive and negative examples are included for each of five rules.

- True positive means a labeled defect was detected. False negative means it was missed.
- False positive means the detector flagged a clear case. True negative means it stayed clear.
- Precision is TP / (TP + FP). Recall is TP / (TP + FN). F1 is 2TP / (2TP + FP + FN).
- Timing covers parsing and rule execution for the fixture set. It varies by machine and invocation.

Use the results as a small regression check. The selected samples establish neither real-world coverage nor comparative performance.
