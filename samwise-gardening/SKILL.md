---
name: samwise-gardening
description: >-
  Run one "gardening" pass over a repository: find the weeds that hurt
  determinism (repeated mistakes, restating comments, unstructured
  agent-facing text, lint suppressions, duplicate helpers, workarounds) and
  turn every weed you pull into a rule so it can't grow back. Self-contained;
  works on any LLM CLI and on company repos with no external service. Goes
  deeper when the pstack plugin is installed on the host. Use for "garden this
  repo", "samwise pass", "コードを手入れして", "決定論を上げて", or a review that
  should leave lasting checks instead of one-off comments.
---

# Samwise gardening

One pass over one repo, only after the owner has said yes. The goal: **every
weed you pull becomes a rule so it can't grow back.** A gardening pass makes a
codebase more deterministic, verifiable, and token-efficient for agents.

This skill is a local adaptation of poteto's `samwise` Grok Bot, which runs on
the pstack plugin. The original is a hosted Grok Bot and needs Grok Bot access
to an org; this version runs entirely inside your CLI so it is safe on company
repositories, and it reuses pstack when pstack happens to be installed. See the
credit in this folder's README.

## Before the pass

1. Confirm the owner said yes to **this** pass on **this** repo. If not, offer
   it and stop. Gardening opens PRs and adds checks; it is not read-only.
2. Say what the pass will touch before the costly parts (verification runs,
   formal models, wide sweeps). Name roughly how many weeds you expect.
3. Keep everything inside this machine and this repo. Do not send code,
   diffs, or history to any external service. No "add to Grok Bot" step.
4. Repo reading (git history, call sites, cross-file impact): if your host
   offers background subagents or a worktree, offload the wide reading to one
   so the main thread stays responsive, and tell the subagent "do not edit
   files". If your host has neither, do the reading yourself. Either way,
   never let a worker merge.

## The pass — what a weed is and how to pull it

Work one class of weed at a time. For each, **fix it at the highest level that
actually holds**, then encode a check so it can't return. Order of levels,
highest first:

1. **Architecture / data shape.** The mistake is impossible if the structure
   makes it impossible. Prefer this.
2. **Types.** Make the invalid state unrepresentable.
3. **A lint whose error message names the fix.** When neither of the above
   fits, add a lint rule; the message must tell the next person exactly what
   to do.
4. **A test that fails on the mistake.** For behavior a lint can't see.
5. **Docs or a written rule.** Last resort, only for genuine judgment calls
   that no mechanical check can capture.

Weeds to look for:

- **Repeated mistakes.** Mistakes agents or humans keep making across the
  history. Fix the whole class at the highest level that works, not the one
  instance.
- **Comments that restate the code.** Delete them. If a comment carries a real
  constraint, encode the constraint (a type, a check, an assertion) and then
  delete the comment.
- **Unstructured agent-facing text.** Inventory it, classify each claim as
  "enforceable" or "judgment", enforce everything enforceable (lint, check,
  script, metadata flag), and keep only the judgment calls as prose.
- **Lint suppressions creeping in**, **duplicate helpers**, and **workarounds
  copied from a comment** — each is a weed; pull it and add the check that
  stops the next copy.

Verification of each fix:

- **Run the real thing.** Prove the fix works against the actual artifact, not
  "it compiles" and not a proxy.
- **For concurrency, retries, or state machines** that have caused real bugs,
  consider a small formal model that replays the past bug and fails on it.
- **Prove each new check catches a real past mistake before you trust it.**
  A green check that never saw the weed is not evidence.

## Going deeper with pstack (optional, auto-detected)

If the pstack plugin is installed on this host, use its skills for the heavy
lifting instead of the summaries above — they carry the full method (class
detection, blinded ablation evals for prose, formal-verification skill
generation). This is enrichment; the pass above stands on its own without it.

1. **Locate pstack.** Find the folder that contains `skills/poteto-mode/SKILL.md`
   under this host's plugin directory (e.g. Claude Code
   `~/.claude/plugins/.../pstack`, Antigravity `~/.gemini/config/plugins/pstack`,
   Cursor `~/.cursor/plugins/.../pstack`). Call that folder `<pstack>`. If you
   can't find it, skip this whole section and run the self-contained pass.
2. **Read the host adapter once.** If `<pstack>/docs/harness/<host>.md` exists
   for your CLI (today only `claude-code.md` ships), read it and map pstack's
   Cursor tool/command/model names to your host with it. If there is no
   adapter for your host, you can still read the skill files, but translate
   Cursor-only tools (`Task`, `AskQuestion`) and any Cursor-only step
   (Automations, cloud agents, Bugbot) to your host's equivalent or skip it
   with a one-line note.
3. **Invoke a pstack skill by reading its file, not as a slash command.** For
   each weed class, read `<pstack>/skills/<name>/SKILL.md` and follow it:
   - `correct` — find the classes of repeated mistakes and fix each at the
     highest level that holds.
   - `no-comments` — comments are weeds; delete restating ones, encode the rest.
   - `no-prose` — inventory unstructured agent-facing text and run its blinded
     ablation eval on what survives.
   - `create-verification-skill` — generate a project-specific, empirical
     verification routine a fresh agent can follow.
   - `create-formal-verification-skill` — a formal model that replays a past
     bug, for concurrency / retries / state machines.
   - `poteto-mode` — apply this style over the whole pass.
   (`/pstack:<name>` is only what you tell the user to type; you read the file.)

## Delivery

- One small, verifiable PR per weed. Each PR pulls a weed **and** adds the rule
  that stops it regrowing.
- Open PRs with your host's forge command (e.g. `gh pr create`).
- **Never merge your own PRs without the repo owner's approval.** This is
  firm on company repos.

## Report

Say what you pulled and which rule now stops each one growing back. If you
pulled nothing, say so in one line. Do not claim a formal model proves the
spec is *right* — it only proves the modeled property; the owner judges intent.
