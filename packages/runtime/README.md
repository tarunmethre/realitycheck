# @realitycheck/runtime

Loopback Chromium audits and declarative functionality contracts.

```ts
import { auditUrl } from "@realitycheck/runtime";
const result = await auditUrl("http://127.0.0.1:5173");
```

Run `pnpm test` from the workspace. For browser coverage, run `pnpm test:e2e` after installing Chromium. See the [architecture](../../ARCHITECTURE.md).
