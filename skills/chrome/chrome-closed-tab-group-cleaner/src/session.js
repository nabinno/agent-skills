"use strict";

const fs = require("fs");
const path = require("path");

const UUID_RE =
  /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

function latestSessionFile(sessionsDir) {
  if (!fs.existsSync(sessionsDir)) return null;
  const files = fs
    .readdirSync(sessionsDir)
    .filter((name) => name.startsWith("Session_"))
    .map((name) => {
      const full = path.join(sessionsDir, name);
      return { full, mtime: fs.statSync(full).mtimeMs };
    })
    .sort((a, b) => b.mtime - a.mtime);
  return files[0] ? files[0].full : null;
}

function readOpenSavedGroupIds(sessionsDir) {
  const file = latestSessionFile(sessionsDir);
  if (!file) return { ok: true, ids: new Set(), file: null };
  const data = fs.readFileSync(file);
  const ids = new Set();
  const text = data.toString("latin1");
  for (const match of text.matchAll(UUID_RE)) {
    ids.add(match[0].toLowerCase());
  }
  return { ok: true, ids, file };
}

module.exports = {
  latestSessionFile,
  readOpenSavedGroupIds,
};
