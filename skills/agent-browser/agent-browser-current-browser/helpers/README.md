# Bundled helpers

Reusable browser operations bundled with this skill. Each helper is a shell script or Node.js module that runs through `cb` — no direct CDP connections.

## Structure

```
helpers/
└── <domain>/          # e.g. common, slack, google
    └── <operation>    # e.g. wait-for-load, find-button
```

## Metadata format

Every helper must start with a frontmatter block so the agent can discover it without loading the full implementation:

```bash
# name: <domain>/<operation>
# description: <one-line summary>
# inputs: <comma-separated names>
# outputs: <comma-separated names>
# side_effects: <none | navigates | writes | destructive>
```

## Constraints

- Accept a `CB_SESSION` env var or `--session` argument; never open their own `cb` session.
- Return structured output (JSON or key=value lines) so callers can parse results.
- Exit non-zero and print a one-line error on failure.
- Never read or write `~/.local/share/cb/` — that is the user-local layer.

## User-local helpers

Session-generated helpers live in `~/.local/share/cb/helpers/<domain>/` and follow the same metadata format. They are not tracked in this repository. Promote a local helper here only after validation and explicit review.
