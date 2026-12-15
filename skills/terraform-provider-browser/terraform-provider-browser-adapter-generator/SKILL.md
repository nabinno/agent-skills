---
name: terraform-provider-browser-adapter-generator
description: Explore a SaaS admin UI in the user's current browser and write the first version of a terraform-provider-browser adapter (one YAML per SaaS) so its UI-only settings can be managed with Terraform. Produces the resource schema and read/create/update/delete/import steps using stable locators, read-first (safe) ordering, and a confirm guard on irreversible actions. Use when the user wants to put an API-less SaaS under Terraform, asks to 「アダプターを作って」「freeeのアダプターを生成して」「この管理画面をTerraform管理したい」, or names a SaaS admin screen to IaC-ify. Pairs with terraform-provider-browser-adapter-maintainer (fixes adapters when the UI changes).
---

# terraform-provider-browser: adapter generator

Write the first version of an **adapter** for
[`terraform-provider-browser`](https://github.com/nabinno/terraform-provider-browser):
a YAML file describing how to Create / Read / Update / Delete one SaaS's
UI-only settings through its web admin screens. The provider interprets this
adapter at runtime, so no Go is recompiled per SaaS.

Read `docs/ADAPTER-FORMAT.md` in the provider repo first — it is the
authoritative spec. This skill is the workflow for filling it in from a live UI.

## Prerequisites

- The adapter's home is the **user's own repo** (what `adapters_dir` points at);
  a new adapter is written there as `adapters/<saas>/`. The provider repo is only
  for the spec (`docs/ADAPTER-FORMAT.md`) and reference examples
  (`examples/adapters/`) — its own `adapters/` holds just `sdk/`.
- The browser driven via the **agent-browser-current-browser** skill (`cb`):
  create one session, pin a background tab, scope it to the right profile/group.
  Never drive the user's real Chrome with bare `agent-browser`.
- The user signed in to the target SaaS in that profile.

## Workflow

1. **Agree the scope first.** Which SaaS, and which settings. If the SaaS has an
   API (or an MCP) for a setting, say so and **leave that to the API** — this
   adapter is only for screens with no API. Confirm the admin URLs.
2. **Explore read-only.** With `cb`, open each settings page and
   `snapshot`/`get`/`eval` to learn the DOM: the form, the field ids, how a
   value is stored, and how a saved item is identified (URL pattern, a
   `data-*` attr). Do not submit or delete anything while exploring.
3. **Choose stable locators.** Prefer CSS ids/classes and `role=`/`text=` over
   snapshot `@eN` refs (those change every snapshot and are non-deterministic).
   For multi-field reads, write one `eval` that returns JSON rather than many
   `get`s — fewer round trips, less flakiness.
4. **Write the adapter**, in this order of safety:
   - `schema` (attributes + types; mark UI-derived ones `computed`).
   - `id` strategy (how to recover the stable id after create).
   - `read` + `import: { ref: read }` — **ship and validate these first.**
   - `create`, then `update` (overwrite with declared values; idempotent).
   - `delete` **with `guard: confirm`** for anything irreversible.
5. **Validate read/import against a real record** (have the user `terraform
   import` an existing setting, or dry-run read), and confirm the values round-
   trip. Only after read is trusted, exercise create/update on a throwaway
   record. Treat create/delete as human-gated during bring-up.
6. **Commit the adapter** to the user's own repo, next to their `.tf`/state —
   the adapter is the audit artifact. (If it is meant as a shared starting point,
   contribute it to the provider repo's `examples/adapters/` instead.) Note the
   SaaS and the date the UI was observed, so the maintainer skill can tell when
   the UI has since drifted.

## Rules

- Read-first. Never let exploration cause writes; never add `create`/`delete`
  without the user agreeing to test them.
- `guard: confirm` on every irreversible step (deletes, destructive toggles).
- No credentials in the adapter — the browser session carries the login.
- Keep steps declarative (the bounded verb + `{{ }}` + `foreach`/`when` set in
  the spec). Don't smuggle logic into templates; if a value needs shaping,
  compute it in `eval` on the page.
- Hand the finished adapter to the user for review before it manages anything
  real. The generator proposes; a human approves.
