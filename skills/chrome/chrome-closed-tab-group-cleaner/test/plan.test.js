"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { buildPlan, keysToDelete } = require("../src/plan");

function group(id, title) {
  return {
    key: `saved_tab_group-dt-${id}`,
    id,
    parsed: { guid: id, kind: "group", title, url: "", groupGuid: id },
  };
}

function tab(id, groupGuid, url) {
  return {
    key: `saved_tab_group-dt-${id}`,
    id,
    parsed: { guid: id, kind: "tab", title: "", url, groupGuid },
  };
}

describe("delete plan", () => {
  it("keeps groups present in the latest session and deletes closed groups", () => {
    const records = [
      group("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa", "Open"),
      tab("bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb", "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa", "https://open.example/"),
      group("cccccccc-cccc-cccc-cccc-cccccccccccc", "Closed"),
      tab("dddddddd-dddd-dddd-dddd-dddddddddddd", "cccccccc-cccc-cccc-cccc-cccccccccccc", "https://closed.example/"),
      tab("eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee", "ffffffff-ffff-ffff-ffff-ffffffffffff", "https://orphan.example/"),
    ];
    const plan = buildPlan(records, new Set(["aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"]));
    assert.deepEqual(plan.keptGroupIds, ["aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"]);
    assert.equal(plan.closedGroups.length, 1);
    assert.equal(plan.closedTabs.length, 1);
    assert.equal(plan.orphanTabs.length, 1);
    const keys = keysToDelete(records, new Map([["cccccccc-cccc-cccc-cccc-cccccccccccc", ["saved_tab_group-md-cccccccc-cccc-cccc-cccc-cccccccccccc"]]]), plan.deleteIds);
    assert.ok(keys.includes("saved_tab_group-dt-cccccccc-cccc-cccc-cccc-cccccccccccc"));
    assert.ok(keys.includes("saved_tab_group-md-cccccccc-cccc-cccc-cccc-cccccccccccc"));
    assert.ok(!keys.includes("saved_tab_group-dt-aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"));
  });
});
