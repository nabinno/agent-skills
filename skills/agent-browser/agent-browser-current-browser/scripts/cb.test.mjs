import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { SESSION_RE, isValidSession, ensureDecision, withPrefix } from "./cb-session.mjs";

test("hub start checks TCP before launching a Chrome connection", () => {
  const cache = fs.mkdtempSync(path.join(os.tmpdir(), "cb-preflight-"));
  try {
    const cb = fileURLToPath(new URL("./cb", import.meta.url));
    const r = spawnSync(process.execPath, [cb, "hub", "start"], {
      encoding: "utf8",
      env: { ...process.env, XDG_CACHE_HOME: cache, CDP_URL: "ws://127.0.0.1:1/devtools/browser/fixture" },
    });
    assert.equal(r.status, 1, r.stderr);
    assert.match(r.stderr, /could not reach Chrome's CDP port/);
    assert.doesNotMatch(r.stderr, /connecting to Chrome/);
    assert.equal(fs.existsSync(path.join(cache, "cb", "hub.json")), false);
  } finally {
    fs.rmSync(cache, { recursive: true, force: true });
  }
});

test("session name validation matches cb's rule", () => {
  for (const ok of ["cb-1208074227-e31bb9", "cb-tf-freee", "cb-a_b-C9"]) {
    assert.equal(isValidSession(ok), true, ok);
    assert.equal(SESSION_RE.test(ok), true, ok);
  }
  for (const bad of ["", "freee", "cb", "cb-", "cb-bad name", "tf/freee", "CB-x", "cb-日本語"]) {
    assert.equal(isValidSession(bad), false, bad);
  }
});

const probe = (stateExists, daemonLive) => () => ({ stateExists, daemonLive });

test("ensure reuses a live session, revives an idled-out one, and creates when there is no state", () => {
  const name = "cb-tf-freee";
  assert.deepEqual(ensureDecision(name, probe(true, true)), { ok: true, name, reuse: true, revive: false });
  // daemon ended by --idle-timeout but the state (and its tab) is still there
  assert.deepEqual(ensureDecision(name, probe(true, false)), { ok: true, name, reuse: true, revive: true });
  // no state: create, whether or not a stray daemon is around
  assert.deepEqual(ensureDecision(name, probe(false, true)), { ok: true, name, reuse: false, revive: false });
  assert.deepEqual(ensureDecision(name, probe(false, false)), { ok: true, name, reuse: false, revive: false });
});

test("ensure adds the cb- prefix when missing and probes the prefixed name", () => {
  assert.equal(withPrefix("pr98"), "cb-pr98");
  assert.equal(withPrefix("cb-pr98"), "cb-pr98");
  const seen = [];
  const d = ensureDecision("pr98", (s) => (seen.push(s), { stateExists: true, daemonLive: true }));
  assert.deepEqual(d, { ok: true, name: "cb-pr98", reuse: true, revive: false });
  assert.deepEqual(seen, ["cb-pr98"]);
});

test("ensure rejects an unusable session name before touching the filesystem", () => {
  let probed = false;
  const d = ensureDecision("not valid", () => ((probed = true), { stateExists: true, daemonLive: true }));
  assert.equal(d.ok, false);
  assert.match(d.reason, /letters, digits/);
  assert.equal(probed, false);
});
