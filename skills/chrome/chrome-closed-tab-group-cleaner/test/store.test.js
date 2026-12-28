"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { ClassicLevel } = require("classic-level");
const { encodeSavedTabGroupData } = require("../src/proto");
const { readStore, deleteKeys } = require("../src/store");
const { buildPlan, keysToDelete } = require("../src/plan");

describe("leveldb store", () => {
  it("lists and deletes closed saved groups", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ctgc-store-"));
    const db = new ClassicLevel(dir, { keyEncoding: "utf8", valueEncoding: "buffer" });
    await db.open();
    await db.put(
      "saved_tab_group-dt-aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
      encodeSavedTabGroupData({
        guid: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
        kind: "group",
        title: "Keep",
      })
    );
    await db.put(
      "saved_tab_group-dt-cccccccc-cccc-cccc-cccc-cccccccccccc",
      encodeSavedTabGroupData({
        guid: "cccccccc-cccc-cccc-cccc-cccccccccccc",
        kind: "group",
        title: "Drop",
      })
    );
    await db.put(
      "saved_tab_group-dt-dddddddd-dddd-dddd-dddd-dddddddddddd",
      encodeSavedTabGroupData({
        guid: "dddddddd-dddd-dddd-dddd-dddddddddddd",
        kind: "tab",
        groupGuid: "cccccccc-cccc-cccc-cccc-cccccccccccc",
        url: "https://example.com/",
        title: "Drop tab",
      })
    );
    await db.put("saved_tab_group-md-cccccccc-cccc-cccc-cccc-cccccccccccc", Buffer.from("meta"));
    await db.put("saved_tab_group-GlobalMetadata", Buffer.from("global"));
    await db.close();

    const before = await readStore(dir);
    const plan = buildPlan(before.records, new Set(["aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"]));
    const keys = keysToDelete(before.records, before.metaKeysById, plan.deleteIds);
    await deleteKeys(dir, keys);
    const after = await readStore(dir);
    const ids = after.records.map((r) => r.id).sort();
    assert.deepEqual(ids, ["aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"]);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
