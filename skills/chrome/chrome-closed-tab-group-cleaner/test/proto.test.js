"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { parseSavedTabGroupData, encodeSavedTabGroupData } = require("../src/proto");

describe("saved tab group protobuf", () => {
  it("round-trips a group record", () => {
    const encoded = encodeSavedTabGroupData({
      guid: "11111111-1111-1111-1111-111111111111",
      kind: "group",
      title: "Research",
    });
    const parsed = parseSavedTabGroupData(encoded);
    assert.equal(parsed.kind, "group");
    assert.equal(parsed.guid, "11111111-1111-1111-1111-111111111111");
    assert.equal(parsed.title, "Research");
  });

  it("round-trips a tab record", () => {
    const encoded = encodeSavedTabGroupData({
      guid: "22222222-2222-2222-2222-222222222222",
      kind: "tab",
      groupGuid: "11111111-1111-1111-1111-111111111111",
      title: "Example",
      url: "https://example.com/",
    });
    const parsed = parseSavedTabGroupData(encoded);
    assert.equal(parsed.kind, "tab");
    assert.equal(parsed.groupGuid, "11111111-1111-1111-1111-111111111111");
    assert.equal(parsed.url, "https://example.com/");
  });
});
