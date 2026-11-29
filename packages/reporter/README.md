# @realitycheck/reporter

Pure renderers for terminal, JSON, SARIF, Markdown and portable HTML.

```ts
import { scan } from "@realitycheck/core";
import { html } from "@realitycheck/reporter";
const report = html(await scan("."));
```

Run `pnpm test` from the workspace. For browser coverage, run `pnpm test:e2e` after installing Chromium. See the [architecture](../../ARCHITECTURE.md).
