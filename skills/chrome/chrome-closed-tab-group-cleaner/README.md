# chrome-closed-tab-group-cleaner

Bulk-delete **closed** Chrome saved tab groups on profiles whose windows are closed.

Chrome can close a tab group and keep it in the saved-group menu. There is no built-in bulk delete. This skill reads each unloaded profile's `Sync Data/LevelDB` store and removes closed groups, their tabs, and leftover orphan tab records. Open groups stay.

## Ask an agent

「閉じているタブグループを一括削除して」

The agent lists profiles, skips any profile whose Chrome window is still open, dry-runs the delete on unloaded profiles, then applies it. It does not close Chrome for you.

## Commands

```bash
SKILL=~/.ghq.d/src/github.com/nabinno/agent-skills/skills/chrome/chrome-closed-tab-group-cleaner
cd "$SKILL" && npm install

node "$SKILL/bin/chrome-closed-tab-group-cleaner.js" list
node "$SKILL/bin/chrome-closed-tab-group-cleaner.js" delete --profile "Profile 1"
node "$SKILL/bin/chrome-closed-tab-group-cleaner.js" delete --profile "Profile 1" --apply
```

`delete` is a dry-run unless `--apply` is set. `--apply` writes a backup under `~/.cache/chrome-closed-tab-group-cleaner/` first.

## Requirements

- Node.js 18 or later
- Google Chrome user data directory
- The target Chrome **profile window must be closed** before `--apply`
- Saved Tab Groups sync should be off. If sync is on, a local delete can be restored from the account.

On WSL, the default user data path is the Windows Chrome profile under `/mnt/c/Users/<user>/AppData/Local/Google/Chrome/User Data`.

The checks the agent makes are in `SKILL.md`.

## Tests

```bash
npm test
```
