# Implementation plan

1. Ship a static CLI with scoped discovery, Babel rules, validated configuration, reports and tested examples.
2. Add cross-file analysis, framework adapters, a rule SDK and SARIF.
3. Execute explicitly authorized browser contracts and correlate evidence.
4. Build the report viewer and reproducible benchmark.
5. Validate package archives, CI and contributor workflows.

Static analysis treats source as text and never loads project modules. Findings use stable source locations and explicit certainty. The CLI consumes public workspace package entry points. Browser origin policy and package publication are independent of static scanning.
