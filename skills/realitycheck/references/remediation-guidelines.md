# Remediation guidelines

Replace empty handlers, fake responses, hardcoded demonstration records and unconditional success paths with the intended feature behavior. Surface errors appropriately and preserve security controls. Regression tests must observe an outcome that failed before the fix, such as a missing saved record after reload.

Retain failing tests and actual results. Database persistence and third-party delivery require evidence from a designated test database or integration environment. Use synthetic data and redact credentials from shared evidence.
