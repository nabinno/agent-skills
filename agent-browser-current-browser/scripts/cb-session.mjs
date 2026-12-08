// Pure helpers for cb session naming and the `cb ensure` reuse decision.
// Kept separate from the cb script so they can be unit-tested (cb.test.mjs)
// without a browser, a hub, or running cb's main.

export const SESSION_RE = /^cb-[A-Za-z0-9_-]+$/;

export const isValidSession = (s) => SESSION_RE.test(s);

// Decide whether `cb ensure <session>` should reuse an existing session or
// create a fresh one under that exact name. Pure: the caller injects the two
// filesystem facts (does a state file exist, is its daemon alive), so the
// branch logic is testable in isolation.
export function ensureDecision(session, { stateExists, daemonLive }) {
  if (!isValidSession(session)) {
    return { ok: false, reason: `session name must look like cb-xxxx (got '${session}')` };
  }
  return { ok: true, reuse: Boolean(stateExists && daemonLive) };
}
