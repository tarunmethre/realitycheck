# AI coding agent integration

The [RealityCheck skill](../skills/realitycheck/SKILL.md) guides agents through evidence collection and completion claims. Copy the entire skill directory to the project-specific destination for your agent. See the [installation matrix](../skills/realitycheck/README.md) for Codex, Claude Code and Cursor.

From a checkout, verify the helper with:

```sh
node skills/realitycheck/scripts/verify-project.mjs examples/broken-react-app --cli packages/cli/dist/index.js
```

The helper runs a read-only scan. Review findings and run authorized application tests before classifying requested functionality as verified.
