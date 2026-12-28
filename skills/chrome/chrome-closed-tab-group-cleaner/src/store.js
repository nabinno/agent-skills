"use strict";

const { ClassicLevel } = require("classic-level");
const { parseSavedTabGroupData } = require("./proto");

const DATA_PREFIXES = ["saved_tab_group-dt-", "A-saved_tab_group-dt-"];
const META_PREFIXES = ["saved_tab_group-md-", "A-saved_tab_group-md-"];

function isDataKey(key) {
  return DATA_PREFIXES.some((prefix) => key.startsWith(prefix));
}

function isMetaKey(key) {
  return META_PREFIXES.some((prefix) => key.startsWith(prefix));
}

function idFromKey(key) {
  for (const prefix of [...DATA_PREFIXES, ...META_PREFIXES]) {
    if (key.startsWith(prefix)) return key.slice(prefix.length);
  }
  return null;
}

async function readStore(leveldbDir) {
  const db = new ClassicLevel(leveldbDir, {
    createIfMissing: false,
    keyEncoding: "utf8",
    valueEncoding: "buffer",
  });
  await db.open();
  const records = [];
  const metaKeysById = new Map();
  try {
    for await (const [key, value] of db.iterator()) {
      if (isMetaKey(key)) {
        const id = idFromKey(key);
        const list = metaKeysById.get(id) || [];
        list.push(key);
        metaKeysById.set(id, list);
        continue;
      }
      if (!isDataKey(key)) continue;
      let parsed = null;
      try {
        parsed = parseSavedTabGroupData(value);
      } catch {
        parsed = null;
      }
      records.push({
        key,
        id: idFromKey(key),
        parsed,
      });
    }
  } finally {
    await db.close();
  }
  return { records, metaKeysById };
}

async function deleteKeys(leveldbDir, keys) {
  if (keys.length === 0) return;
  const db = new ClassicLevel(leveldbDir, {
    createIfMissing: false,
    keyEncoding: "utf8",
    valueEncoding: "buffer",
  });
  await db.open();
  try {
    const batch = db.batch();
    for (const key of keys) batch.del(key);
    await batch.write();
  } finally {
    await db.close();
  }
}

module.exports = {
  readStore,
  deleteKeys,
  isDataKey,
  isMetaKey,
  idFromKey,
};
