---
name: agent-browser-current-browser
description: Connect agent-browser to the user's already-open Chrome/Edge through scripts/cb, preserving tabs and login state. Use for requests about the current browser, a named Chrome profile or tab group, or concurrent browser agents.
---

# Current browser via cb

Use `scripts/cb` from this directory to drive the user's real Chrome/Edge in a pinned background tab. Do not restart Chrome, launch another profile, or use bare `agent-browser connect`/commands. Those actions can disrupt the user, trigger another debugging approval, or collide with other agents. Never use `agent-browser close --all`, `Target.activateTarget`, or `Page.bringToFront`.

```bash
CB=~/.ghq.d/src/github.com/nabinno/agent-skills/skills/agent-browser/agent-browser-current-browser/scripts/cb
$CB ensure <unique-chat-name> [--own-group "task"] [--profile <profile>]
$CB <printed-name> open "https://example.com"
$CB <printed-name> snapshot -i -c
```

Pick a session name unique to this chat, reuse the printed name literally across turns, and stay in its pinned tab. `ensure` reattaches to the same tab after the daemon idles out; do not call `done` while the chat continues. Use `done` only when asked to detach or genuinely finished with that group; it leaves tabs open. Use `done --close` only when asked to close tabs. Never take the user's focus: `show` only when requested. If the pinned tab is gone, recover with `tab new <url>`, not someone else's tab. If parallel agents use the browser, each needs a different session name.

## Choose the smallest useful observation

Decide from the task; the user does not need to specify an observation mode. Return only the evidence needed for the next action or answer.

| Need | First command | Escalate when needed |
| --- | --- | --- |
| Find a button, field, or link | `snapshot -i -c` | `snapshot -c` if status or nearby text matters |
| Read an article, list, or form details | `snapshot -s "main" -c` when that selector exists | `snapshot -c` to discover the right container, then scope it |
| Check a known result or value | `get text <selector>` or `get value <selector>` | A scoped snapshot if the target moved |
| Compare a changed page | `diff snapshot` after an initial snapshot | A fresh scoped snapshot if the diff is insufficient |

Avoid full-page snapshots and screenshots by default. `-i` omits noninteractive text, so do not use it to verify article content, status messages, or completed writes. `-d` and `--max-output` can hide needed evidence; use them only when the omitted portion is irrelevant. After navigation, iframe replacement, or a failed/stale `@eN` reference, take a fresh snapshot before acting. Reuse a valid reference or stable selector for a known control instead of inspecting the whole page again. Keep any shell filtering narrow enough to preserve the text needed for the decision.

These are agent-browser commands passed through `cb`; do not call the bare CLI to act on Chrome. The installed `agent-browser skills get core --ref commands` describes snapshot and `get` options.

## Scope and connection

- `cb new` or `ensure` without options creates its own background group in the last active profile. If the user names a profile or group, scope the session with `--profile` and/or `--group`. In an existing group, use `tab new <url>` unless the user wants an existing tab navigated. Do not leave the chosen scope or use `allow <tN>` without the user's agreement.
- `cb` uses `cb-hub` to keep one CDP connection and one Chrome debugging approval. Do not connect to Chrome's real endpoint yourself or stop the hub without a reason. The first connection may require the user to approve Chrome's remote debugging dialog.
- Remote debugging must be enabled in the target browser through `chrome://inspect/#remote-debugging`. On WSL2, mirrored networking is also required. Never run `wsl --shutdown` without explicit user confirmation; it ends every WSL session.
- If `cb-bridge` is unavailable in the profile, `cb` may use an ungrouped tab. If the browser connection still fails after checking prerequisites, ask before using a fresh browser or restarting Chrome.

For one-time setup, host-specific commands, group behavior, Slack links, and troubleshooting, read [the extended guide](references/full-guide.md) **only when that situation arises**. Browser host code is in `scripts/platform.mjs`; do not infer browser state from Chrome's `/json` endpoints, which can return 404 despite a working CDP connection.

## Reusable helpers

Before issuing individual browser commands, look for an existing helper:

1. `helpers/<domain>/` within this skill directory (bundled, reviewed operations)
2. `~/.local/share/cb/helpers/<domain>/` (user-local, session-generated)

Bundled common helpers (call with `CB=<path/to/cb> CB_SESSION=<session>`):

| Helper | Replaces |
| --- | --- |
| `helpers/common/wait-for-selector <sel> [timeout]` | Polling snapshot loop after navigation or AJAX |
| `helpers/common/get-page-info` | Snapshot just to read URL/title |
| `helpers/common/assert-text <sel> <expected>` | Scoped snapshot just to verify visible text |
| `helpers/common/fill-verified <@ref> <text>` | fill + postcondition snapshot |

Prefer an existing helper over re-exploring the same workflow. When a workflow is likely to recur, extract it and save to `~/.local/share/cb/helpers/<domain>/`.

All helpers must:
- Use the existing `cb` session and tab ownership model — never connect directly to CDP.
- Keep intermediate browser observations inside the helper; return only task-relevant results.
- Verify postconditions after write operations; handle timeouts and stale selectors explicitly.
- Never persist credentials, cookies, or sensitive page content.

Load only the metadata for helpers relevant to the current task. Load the full implementation only when debugging or extending a helper.

Do not modify bundled helpers automatically. Promote a local helper into the skill only after validation and explicit review.
