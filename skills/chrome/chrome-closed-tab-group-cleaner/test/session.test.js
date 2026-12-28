"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { readOpenSavedGroupIds } = require("../src/session");

describe("session scan", () => {
  it("reads UUIDs from the newest Session file", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ctgc-session-"));
    fs.writeFileSync(path.join(dir, "Session_1"), "old aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa");
    const newer = path.join(dir, "Session_2");
    fs.writeFileSync(newer, "open cccccccc-cccc-cccc-cccc-cccccccccccc");
    const past = Date.now() / 1000 - 60;
    fs.utimesSync(path.join(dir, "Session_1"), past, past);
    const result = readOpenSavedGroupIds(dir);
    assert.equal(result.ok, true);
    assert.equal(result.ids.has("cccccccc-cccc-cccc-cccc-cccccccccccc"), true);
    assert.equal(result.ids.has("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"), false);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
