---
name: terraform-provider-browser-adapter-maintainer
description: Repair a terraform-provider-browser adapter after the SaaS UI changes (selector drift, moved pages, renamed fields) by re-exploring the live admin screen in the user's current browser and patching only the broken steps, then running a read round-trip regression check. Use when a browser_resource plan/apply fails on a step, when the user says 「アダプターが壊れた」「freeeのUIが変わってTerraformが失敗する」「セレクタを直して」, or to periodically check adapters still match the UI. Pairs with terraform-provider-browser-adapter-generator (writes the first version).
---

# terraform-provider-browser: adapter maintainer

Keep an existing [`terraform-provider-browser`](https://github.com/nabinno/terraform-provider-browser)
adapter working when the SaaS changes its UI. SaaS admin screens drift
(selectors, page paths, field names), which breaks the adapter's steps. This
skill diagnoses the break against the live UI and patches the minimum.

Read `docs/ADAPTER-FORMAT.md` in the provider repo first.

## Prerequisites

Same as the generator: the user's adapter repo (where the failing adapter
lives, i.e. what `adapters_dir` points at), the provider repo's
`docs/ADAPTER-FORMAT.md` for the spec, the browser driven via
**agent-browser-current-browser** (`cb`) in a pinned, scoped background tab, and
the user signed in to the SaaS.

## Workflow

1. **Locate the break.** From the failing `terraform plan`/`apply` output (or a
   reported symptom), find which resource `type`, which operation
   (read/create/update/delete), and which step failed.
2. **Reproduce read-only.** With `cb`, open the relevant page and confirm what
   changed: a selector no longer matches, the page moved, a field was renamed,
   or a success marker changed. Use `snapshot`/`get`/`eval` only — no writes
   while diagnosing.
3. **Patch the minimum.** Fix only the broken step(s): update the selector,
   URL, or `eval`. Keep the fix on stable locators (CSS/role/text, never `@eN`).
   Don't rewrite working steps or change the schema unless the UI genuinely
   added/removed a field (schema changes are a bigger decision — flag them).
4. **Regression-check read.** Run the `read` round-trip against a known record
   and confirm the values come back unchanged (read is the source of truth; if
   it drifts silently, every plan is wrong). Only then re-test create/update on
   a throwaway record, human-gated.
5. **Record the drift.** Commit the patch noting the SaaS, the date the UI
   change was observed, and what moved — so the next drift is easy to reason
   about and the adapter's "last verified" date advances.

## Rules

- Smallest possible diff. Fix the break, not the file.
- Read-only diagnosis; never let reproduction cause writes.
- Preserve `guard: confirm` on irreversible steps — never remove a guard to
  "make it pass".
- No credentials in the adapter.
- A schema change (field added/removed in the UI) affects Terraform state and
  user configs — surface it to the user rather than silently editing the schema.
