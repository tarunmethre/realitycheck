# Limitations

Static analysis detects documented AST patterns and does not execute source. It cannot resolve arbitrary imported callbacks, establish business semantics or verify runtime persistence. React examples are exercised for static findings. Next.js and Express are manifest classifications.

The dashboard runs trusted RealityCheck tests from its source checkout. It cannot run arbitrary commands or a scanned application's test scripts. Its browser suite uses Chromium. It can view imported snippets as text, and static scans omit raw source. Application browser checks are HTTP loopback only. Contracts cover observable local behavior, including reload, DOM, download and storage assertions. They block write HTTP methods and redirects, and do not retain console contents, screenshots, headers, response bodies, DOM snapshots or traces. New-session persistence, framework-specific route analysis and a centralized runtime evidence explorer remain planned.

See [roadmap](../ROADMAP.md) and [progress](../PROGRESS.md).
