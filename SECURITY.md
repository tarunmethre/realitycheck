# Security

Use [GitHub private vulnerability reporting](https://github.com/tarunmethre/realitycheck/security/advisories/new) for suspected vulnerabilities. Include the affected version or commit, a minimal reproduction with synthetic data, and the impact you observed.

Static scans read project files without loading project dependencies or executing project code. Built-in evidence omits raw source and request data. Treat generated reports as sensitive because they may contain project paths. Custom programmatic rules run with the caller's permissions. Do not register untrusted rules.

The dashboard binds to loopback and checks Host and Origin. Its local token protects state-changing requests. Use it only within your local user session. Audits are constrained to the launch directory and exclude symlinked entries. Local reports are stored with restrictive file permissions. The curated Vitest registry executes RealityCheck's own tests. Review test source and use synthetic inputs before sharing exported assertion details.

Use runtime checks only against trusted loopback test applications. Interception limits browser HTTP requests and WebSockets. The origin check does not establish what the application server does with a request. Do not put credentials or personal information in contracts. Report summaries omit assertion values and raw application messages.
