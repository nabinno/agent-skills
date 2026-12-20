#!/usr/bin/env bash
# Symlink every skill under this repo's skills/ directory into the
# skills directories of Claude Code, Codex, Grok, Antigravity, and .agents,
# so all CLIs pick up the same skill set without duplicating files.
#
# Safe to re-run. Does not touch Codex's reserved skills/.system directory
# or anything that isn't a symlink this script itself would create.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

CLAUDE_SKILLS="${CLAUDE_HOME:-${CLAUDE_CONFIG_DIR:-$HOME/.claude}}/skills"
CODEX_SKILLS="${CODEX_HOME:-$HOME/.codex}/skills"
GROK_SKILLS="${GROK_HOME:-$HOME/.grok}/skills"
AGY_SKILLS="${GEMINI_CONFIG_DIR:-$HOME/.gemini/config}/skills"
AGENTS_SKILLS="${AGENTS_HOME:-$HOME/.agents}/skills"

SKILL_TARGETS=(
  "$CLAUDE_SKILLS"
  "$CODEX_SKILLS"
  "$GROK_SKILLS"
  "$AGY_SKILLS"
  "$AGENTS_SKILLS"
)

# Other Claude Code config dirs (Bedrock, Pro, Together, default). Only those that already
# exist are linked, so a machine without them is left alone.
for extra in "$HOME/.claude" "$HOME/.claude-bedrock" "$HOME/.claude-pro" "$HOME/.claude-enterprise" "$HOME/.claude-together"; do
  [ -d "$extra" ] || continue
  [ "$extra/skills" = "$CLAUDE_SKILLS" ] && continue
  SKILL_TARGETS+=("$extra/skills")
done

for target_base in "${SKILL_TARGETS[@]}"; do
  [ -d "$target_base" ] || mkdir -p "$target_base"
done

link_skill() {
  local skill_dir="$1" target_base="$2" name old_skill_dir
  name="$(basename "$skill_dir")"
  local link="$target_base/$name"
  old_skill_dir="$REPO_ROOT/$name"

  if [ -e "$link" ] && [ ! -L "$link" ]; then
    echo "skip $link (exists and is not a symlink managed by this script)" >&2
    return
  fi
  if [ -L "$link" ]; then
    if [ "$(readlink -f "$link")" = "$(readlink -f "$skill_dir")" ]; then
      return
    fi
    if [ "$(readlink "$link")" = "$old_skill_dir" ]; then
      ln -sfn "$skill_dir" "$link"
      echo "linked $link -> $skill_dir"
      return
    fi
    echo "skip $link (symlink is not managed by this script)" >&2
    return
  fi
  ln -sfn "$skill_dir" "$link"
  echo "linked $link -> $skill_dir"
}

while IFS= read -r -d '' skill_file; do
  skill_dir="$(dirname "$skill_file")"
  for target_base in "${SKILL_TARGETS[@]}"; do
    link_skill "$skill_dir" "$target_base"
  done
done < <(find "$REPO_ROOT/skills" -name SKILL.md -type f -print0)
