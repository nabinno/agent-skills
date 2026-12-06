# samwise-gardening

Run one **gardening pass** over a repository: find the weeds that hurt
determinism and turn every weed you pull into a rule so it can't grow back. The
pass leaves a codebase more deterministic, verifiable, and token-efficient for
agents — lasting checks instead of one-off review comments.

Self-contained: it runs entirely inside your LLM CLI with no external service,
so it is safe on company repositories. When the [pstack](https://github.com/cursor/plugins/tree/main/pstack)
plugin is installed on the host, the skill reads pstack's skills by path to go
deeper (class detection, blinded ablation evals, formal-verification skill
generation); without pstack it runs the inlined method and still works on every
CLI.

## What it does

- Confirms the owner said yes, then works one class of weed at a time.
- Fixes each weed at the highest level that holds — architecture, then types,
  then a lint whose message names the fix, then a test, and docs/rules only for
  judgment calls.
- Weeds: repeated mistakes, comments that restate code, unstructured
  agent-facing text, lint suppressions, duplicate helpers, copied workarounds.
- Verifies by running the real thing, and proves each new check catches a real
  past mistake before trusting it.
- One small PR per weed; never merges its own PRs without the owner's approval.

## Ask an agent

- 「このリポジトリを手入れして（samwise パス）」
- 「決定論を上げたい。指摘じゃなくチェックとして残して」
- 「garden this repo」

## Requirements

- No hard requirement. Runs on any CLI the repo syncs to (Claude Code, Codex,
  Grok, Antigravity, `.agents`).
- Optional: the pstack plugin on the host for the deeper path. pstack ships a
  host adapter only for Claude Code today; on other hosts the skill still reads
  pstack's files and translates or skips Cursor-only steps.

## Credit

Adapted from poteto's (Lauren Tan, [@poteto](https://x.com/poteto)) `samwise`
Grok Bot, which runs on pstack. pstack is MIT-licensed
([cursor/plugins](https://github.com/cursor/plugins)). The original `samwise`
is a hosted Grok Bot (`x.ai/bot/...`); this is a local, CLI-portable adaptation
for use on repositories that can't be exposed to a hosted bot.
