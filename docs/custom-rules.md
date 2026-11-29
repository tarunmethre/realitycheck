# Custom rules

Use `defineRule` from `@realitycheck/rules` and pass the result explicitly to `scan(target, { customRules: [rule] })` from `@realitycheck/core`. Custom rules execute as trusted code and must be registered by the caller.

```ts
import { scan } from "@realitycheck/core";
import { defineRule } from "@realitycheck/rules";

const rule = defineRule({
  id: "LOCAL001",
  name: "Empty debugger statement",
  description: "A debugger statement appears in source.",
  severity: "low",
  recommendation: "Remove the debugger statement before shipping.",
  analyze({ visit, report }) {
    visit({
      DebuggerStatement({ node }) {
        report(node, "Found a debugger statement.");
      },
    });
  },
});
const result = await scan(".", { customRules: [rule], ruleIds: [rule.id] });
```

Add both positive and negative examples using `tests/unit/rules.test.ts` as a pattern. A rule may narrow applicability with `frameworks`. Framework-specific route adapters are on the [roadmap](../ROADMAP.md). Propose one with fixtures for both known routes and ambiguous or external requests.
