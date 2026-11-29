# Security

Report suspected security issues privately to a maintainer through the repository's private vulnerability reporting channel once enabled. Include a minimal reproduction with synthetic data.

Static scans read project files without loading project dependencies or executing project code. Built-in evidence omits raw source and request data. Treat generated reports as sensitive because they may contain project paths. Custom programmatic rules run with the caller's permissions. Do not register untrusted rules.
