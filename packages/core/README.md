# @realitycheck/core

Read-only file discovery, scanner orchestration and RealityBench.

```ts
import { scan, runBenchmark } from "@realitycheck/core";
const report = await scan(".");
const benchmark = runBenchmark();
```

Run `pnpm test` from the workspace. For browser coverage, run `pnpm test:e2e` after installing Chromium. See the [architecture](../../ARCHITECTURE.md).
