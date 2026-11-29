# @realitycheck/shared

Finding, severity and report types plus scanner configuration validation.

```ts
import { configSchema } from "@realitycheck/shared";
const config = configSchema.parse({ include: ["src/**"] });
```

Run `pnpm test` from the workspace. For browser coverage, run `pnpm test:e2e` after installing Chromium. See the [architecture](../../ARCHITECTURE.md).
