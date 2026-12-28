---
name: chrome-closed-tab-group-cleaner
description: Bulk-delete closed Chrome saved tab groups on unloaded profiles. Use when the user asks to delete leftover closed tab groups, clear the saved tab-group menu, or run 「閉じているタブグループを一括削除」. Skip profiles whose Chrome windows are still open.
---

# Delete closed Chrome tab groups

Chrome's close-group action keeps the group in the saved-group menu. This skill lists those leftover groups and deletes them from an **unloaded** profile store. Do not close the user's open Chrome windows unless they asked for that.

The CLI lives in this skill directory:

```bash
SKILL=~/.ghq.d/src/github.com/nabinno/agent-skills/skills/chrome/chrome-closed-tab-group-cleaner
```

## Safety

- Delete only when the profile is unloaded (`LOCK` can be opened exclusively).
- Keep groups whose saved GUID is in the latest `Sessions/Session_*` file.
- Leave Saved Tab Groups sync off. If sync is on, stop and report it. Do not pass `--allow-sync` unless the user explicitly accepts that a later sync can restore the groups.
- Do not drive the Chrome UI, and do not edit a loaded profile.
- `delete` is a dry-run until `--apply`.

## Run

1. If `node_modules/` is missing, install dependencies in the skill directory:

```bash
cd "$SKILL" && npm install
```

2. List every profile:

```bash
node "$SKILL/bin/chrome-closed-tab-group-cleaner.js" list
```

3. For each **unloaded** profile, dry-run the delete:

```bash
node "$SKILL/bin/chrome-closed-tab-group-cleaner.js" delete --profile "Profile 1"
```

4. If the dry-run shows closed groups or orphan tabs, apply on that unloaded profile:

```bash
node "$SKILL/bin/chrome-closed-tab-group-cleaner.js" delete --profile "Profile 1" --apply
```

5. List again and confirm closed groups and orphan tabs are gone on the profiles that were cleaned.

Skip any profile that is loaded, whose Session file is unreadable, or whose LevelDB copy cannot be opened. Report those profile directory names and say the profile window must be closed before delete can run. Do not retry by closing Chrome yourself.

`--user-data DIR` overrides the Chrome user data directory. On WSL the default is the Windows Chrome path under `/mnt/c/Users/<user>/AppData/Local/Google/Chrome/User Data`.

## Report

For each profile: loaded or not, sync on or off, closed-group count, whether delete ran, backup path if `--apply` wrote one, and any profile left untouched because it was still open.
