---
name: realitycheck
description: Audit web applications for fake functionality, incomplete features, mock data, broken interactions, misleading success messages, and missing persistence. Use after implementing application features, before reporting completion, and before production deployment.
---

# RealityCheck verification

1. Translate requested features into observable outcomes and failure conditions. Inspect the repository, framework, available tests and local test environment.
2. Run the RealityCheck static scan using the installed command or [the source checkout](references/cli-reference.md). Review parsed and skipped sources. Inspect each confirmed or suspected observation before deciding its impact.
3. Find or write targeted tests for behavior the scan cannot establish. Describe expected state, network or persistence outcomes as explicit contracts where appropriate. Execute interactions only against a test target you are authorized to use. See [verification workflow](references/verification-workflow.md).
4. Fix confirmed defects, add regression tests and rerun the checks that support the original claims. Preserve test failures and security controls. See [remediation](references/remediation-guidelines.md).
5. Report verified, failed and unverified functionality separately. Cite actual command outcomes and evidence. See [classification](references/finding-classification.md).

Use this result format with real observations.

```text
REALITYCHECK VERIFICATION
Requested functionality
Verified
Failed
Unverified
Tests
Evidence
Remaining work
```
