# RealityCheck agent skill

Copy the complete `realitycheck` directory into the skill directory for your project, then ask the agent to use RealityCheck to verify a feature. The skill uses [Agent Skills frontmatter](https://agentskills.io/specification) and ships a read-only scan helper.

| Agent       | Project destination            | Documentation                                                     |
| ----------- | ------------------------------ | ----------------------------------------------------------------- |
| Codex       | `.agents/skills/realitycheck/` | [OpenAI Codex skills](https://developers.openai.com/codex/skills) |
| Claude Code | `.claude/skills/realitycheck/` | [Claude Code skills](https://code.claude.com/docs/en/skills)      |
| Cursor      | `.cursor/skills/realitycheck/` | [Cursor Agent Skills](https://cursor.com/docs/skills)             |

Check for an existing destination before copying. Restart or reopen the workspace if the agent has already loaded its skill inventory. The repository validator checks the format and the helper was executed against the examples. Invocation inside each external agent client remains unverified.
