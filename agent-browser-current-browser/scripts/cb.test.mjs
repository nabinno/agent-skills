import assert from "node:assert/strict";
import { test } from "node:test";
import { SESSION_RE, isValidSession, ensureDecision } from "./cb-session.mjs";

test("session name validation matches cb's rule", () => {
  for (const ok of ["cb-1208074227-e31bb9", "cb-tf-freee", "cb-a_b-C9"]) {
    assert.equal(isValidSession(ok), true, ok);
    assert.equal(SESSION_RE.test(ok), true, ok);
  }
  for (const bad of ["", "freee", "cb", "cb-", "cb-bad name", "tf/freee", "CB-x", "cb-日本語"]) {
    assert.equal(isValidSession(bad), false, bad);
  }
});

test("ensure reuses only when a state file and a live daemon both exist", () => {
  const name = "cb-tf-freee";
  assert.deepEqual(ensureDecision(name, { stateExists: true, daemonLive: true }), { ok: true, reuse: true });
  // create (not reuse) when either fact is missing
  assert.deepEqual(ensureDecision(name, { stateExists: true, daemonLive: false }), { ok: true, reuse: false });
  assert.deepEqual(ensureDecision(name, { stateExists: false, daemonLive: true }), { ok: true, reuse: false });
  assert.deepEqual(ensureDecision(name, { stateExists: false, daemonLive: false }), { ok: true, reuse: false });
});

test("ensure rejects an invalid session name before touching the filesystem", () => {
  const d = ensureDecision("not valid", { stateExists: true, daemonLive: true });
  assert.equal(d.ok, false);
  assert.match(d.reason, /cb-xxxx/);
});
