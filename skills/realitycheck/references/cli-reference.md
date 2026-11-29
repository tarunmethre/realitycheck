# CLI reference

Run `node scripts/verify-project.mjs /path/to/project` from this skill directory when `realitycheck` is installed. Use `--cli /path/to/realitycheck/packages/cli/dist/index.js` for a built checkout. The helper runs a read-only JSON scan and preserves its exit code. Supply `--fail-on high` when a threshold is needed.

The CLI supports `scan`, `init`, `rules`, `explain`, `doctor`, `benchmark`, loopback `audit` and `verify`, and the checkout-only `dashboard`. The scan can produce evidence for manual follow-up. A command or config error is exit 2 and requires investigation before interpreting findings.
