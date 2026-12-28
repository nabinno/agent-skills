# agent-skills

Shared [SKILL.md](https://github.com/anthropics/skills) skills, reused across
Claude Code, Codex, Grok, and Antigravity CLIs — all load the same
`<name>/SKILL.md` format, so one skill here works everywhere via symlinks
instead of copies.

## Layout

Skills live under `skills/`. Related skills are grouped by tool; each skill
directory keeps the `{tool-name}-{skill-name}` naming pattern.

```
skills/
  agent-browser/
    agent-browser-current-browser/
  chrome/
    chrome-closed-tab-group-cleaner/
  herdr/
    herdr-<skill-name>/
  pstack/
    pstack-samwise-gardening/
  terraform-provider-browser/
    terraform-provider-browser-<skill-name>/
  agent-plugin-fanout/
  wsl-clipboard-bridge/
```

Each skill directory contains a required `SKILL.md` with frontmatter (`name`,
`description`), plus a `README.md` and optional `scripts/` or `references/`.

## Installing into each CLI

```bash
ghq get nabinno/agent-skills
~/.ghq.d/src/github.com/nabinno/agent-skills/scripts/sync.sh
```

This symlinks every skill here into:

- `~/.claude/skills/<name>` (Claude Code — or `$CLAUDE_HOME` / `$CLAUDE_CONFIG_DIR` if set)
- `~/.codex/skills/<name>` (Codex — leaves the reserved `.system/` subdir alone)
- `~/.grok/skills/<name>` (Grok)
- `~/.gemini/config/skills/<name>` (Antigravity global skills — or `$GEMINI_CONFIG_DIR` if set)
- `~/.agents/skills/<name>` (shared `.agents` workspace skills — or `$AGENTS_HOME` if set)

Re-run `scripts/sync.sh` after adding or moving a skill directory. It updates
links from the former root layout and is idempotent. It never overwrites a
real (non-symlink) directory that happens to already exist with the same name.

## Adding a new skill

1. Create `skills/<tool-name>/<tool-name>-<skill-name>/SKILL.md` and write its
   frontmatter and instructions. For a standalone skill, use
   `skills/<tool-name>-<skill-name>/SKILL.md`.
2. `scripts/sync.sh`
3. Commit and push.

## Skills

- [agent-browser-current-browser](skills/agent-browser/agent-browser-current-browser/README.md) — drive the Chrome or Edge window already open on Windows, from WSL2.
- [chrome-closed-tab-group-cleaner](skills/chrome/chrome-closed-tab-group-cleaner/README.md) — bulk-delete closed Chrome saved tab groups on unloaded profiles.
- [herdr-session-marker](skills/herdr/herdr-session-marker/README.md) — mark each LLM CLI pane fresh (○) or in use (●) in the Herdr Go to picker.
- [herdr-reorder-tabs](skills/herdr/herdr-reorder-tabs/README.md) — reorder tabs in the Herdr session this agent is running in.
- [herdr-tab-code](skills/herdr/herdr-tab-code/README.md) — prefix Herdr tab names with two-letter codes (`AA`, `AB`, `CA` …) to jump from Go to with `/` + two letters.
- [wsl-clipboard-bridge](skills/wsl-clipboard-bridge/README.md) — copy and paste between WSL2 and the Windows clipboard, including Japanese text.
- [agent-plugin-fanout](skills/agent-plugin-fanout/README.md) — install one official marketplace plugin on Claude Code, Codex, Grok Build, and Antigravity.
- [pstack-samwise-gardening](skills/pstack/pstack-samwise-gardening/README.md) — run a gardening pass over a repository and turn every weed pulled into a rule so it can't grow back (deeper with pstack).
- [terraform-provider-browser-adapter-generator](skills/terraform-provider-browser/terraform-provider-browser-adapter-generator/README.md) — explore a SaaS admin UI in the current browser and write the first terraform-provider-browser adapter (YAML) for its API-less settings.
- [terraform-provider-browser-adapter-maintainer](skills/terraform-provider-browser/terraform-provider-browser-adapter-maintainer/README.md) — repair a terraform-provider-browser adapter after the SaaS UI drifts, patching only the broken steps.

## License

[MIT](LICENSE)
