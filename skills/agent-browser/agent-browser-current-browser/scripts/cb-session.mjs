// Pure helpers for cb session naming and the `cb ensure` reuse decision.
// Kept separate from the cb script so they can be unit-tested (cb.test.mjs)
// without a browser, a hub, or running cb's main.

export const SESSION_RE = /^cb-[A-Za-z0-9_-]+$/;

export const isValidSession = (s) => SESSION_RE.test(s);

// The `cb-` prefix is what lets `cb <first-arg> ...` tell a session name from a
// subcommand (new, ensure, hub, ...), so every session name carries it. For
// `cb ensure`, add it when the caller left it off: `pr98` and `cb-pr98` name
// the same session.
export const withPrefix = (name) => (name.startsWith("cb-") ? name : `cb-${name}`);

// Decide what `cb ensure <name>` does (name prefixed with `cb-` if needed):
//   - state file and live daemon: reuse as is;
//   - state file but the daemon ended (idle timeout): reuse and `revive` it on
//     its old tab, so a resumed chat does not open a duplicate tab;
//   - no state file: create a fresh session under that name.
// Pure: the caller injects the filesystem facts through `probe`, called with
// the resolved session name, so the branch logic is testable in isolation.
export function ensureDecision(name, probe) {
  const session = withPrefix(name);
  if (!isValidSession(session)) {
    return {
      ok: false,
      reason: `session name '${name}' may only use letters, digits, '_' and '-' (it becomes '${session}')`,
    };
  }
  const { stateExists, daemonLive } = probe(session);
  return { ok: true, name: session, reuse: Boolean(stateExists), revive: Boolean(stateExists && !daemonLive) };
}
