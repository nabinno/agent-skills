# terraform-provider-browser-adapter-maintainer

Repair a [`terraform-provider-browser`](https://github.com/nabinno/terraform-provider-browser)
adapter after the SaaS UI changes. When a `browser_resource` plan/apply fails on
a step (selector drift, moved page, renamed field), this skill re-explores the
live admin screen in the user's current browser (via `cb`), patches only the
broken steps on stable locators, and runs a `read` round-trip regression check.

Pairs with **terraform-provider-browser-adapter-generator**, which writes the
first version of an adapter.

See [SKILL.md](SKILL.md) for the workflow and rules.
