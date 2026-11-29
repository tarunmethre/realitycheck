# @realitycheck/parser

Babel parsing and scope-aware local binding lookup.

```ts
import { parseSource } from "@realitycheck/parser";
const ast = parseSource("const n: number = 2;", "sample.ts");
```

Run `pnpm test` from the workspace. For browser coverage, run `pnpm test:e2e` after installing Chromium. See the [architecture](../../ARCHITECTURE.md).
