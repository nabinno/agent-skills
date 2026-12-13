# terraform-provider-browser-adapter-generator

Explore a SaaS admin UI in the user's current browser (via `cb`) and write the
first version of a [`terraform-provider-browser`](https://github.com/nabinno/terraform-provider-browser)
adapter — the YAML that lets Terraform manage a SaaS whose settings have no API.

It produces the resource schema and `read`/`create`/`update`/`delete`/`import`
steps, using stable locators, read-first (safe) ordering, and a `confirm` guard
on irreversible actions. The adapter format is specified in the provider repo's
`docs/ADAPTER-FORMAT.md`.

Pairs with **terraform-provider-browser-adapter-maintainer**, which repairs an
adapter after the SaaS UI changes.

See [SKILL.md](SKILL.md) for the workflow and rules.
