# @realitycheck/rules

Static rule registry and trusted programmatic rule SDK.

```ts
import { rules } from "@realitycheck/rules";
console.log(rules.map(({ id }) => id));
```

Run `pnpm test` from the workspace. For browser coverage, run `pnpm test:e2e` after installing Chromium. See the [architecture](../../ARCHITECTURE.md).
