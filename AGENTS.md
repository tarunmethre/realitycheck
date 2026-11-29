# RealityCheck contributor instructions

RealityCheck audits application functionality from reproducible local evidence. See [architecture](ARCHITECTURE.md) for the scanner packages and dashboard data flow.

- Use Node.js 22 LTS and the pinned pnpm version. Install with `pnpm install --frozen-lockfile`.
- Run `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test` and relevant browser checks before claiming completion. Build with `pnpm build`.
- Keep the CLI and dashboard on the same core scanner. Follow strict TypeScript for shared models. For each new detector, add a positive and negative case and explain its evidence boundary.
- Static scans must avoid executing repository source, loading its dependencies or transmitting findings. Dashboard mutations need the local server's authorization token and a fixed runner registry.
- Treat confirmed source behavior, suspected defects and runtime outcomes as distinct evidence. Explain skipped and unverified functionality.
- Update the appropriate reference docs and add reproducible evidence. Use the [RealityCheck skill](skills/realitycheck/SKILL.md) for the self-audit workflow.
