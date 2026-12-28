"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");

function copyLevelDb(srcDir, dstDir) {
  fs.mkdirSync(dstDir, { recursive: true });
  const currentPath = path.join(srcDir, "CURRENT");
  const currentBefore = fs.readFileSync(currentPath, "utf8");
  fs.writeFileSync(path.join(dstDir, "CURRENT"), currentBefore);
  for (const name of fs.readdirSync(srcDir)) {
    if (name === "LOCK" || name === "CURRENT") continue;
    const from = path.join(srcDir, name);
    const stat = fs.statSync(from);
    if (!stat.isFile()) continue;
    fs.copyFileSync(from, path.join(dstDir, name));
  }
  const currentAfter = fs.readFileSync(currentPath, "utf8");
  return currentBefore === currentAfter;
}

function snapshotLevelDb(srcDir, attempts = 5) {
  let lastError = null;
  for (let i = 0; i < attempts; i += 1) {
    const dstDir = fs.mkdtempSync(path.join(os.tmpdir(), "ctgc-leveldb-"));
    try {
      const stable = copyLevelDb(srcDir, dstDir);
      if (!stable) {
        fs.rmSync(dstDir, { recursive: true, force: true });
        continue;
      }
      return dstDir;
    } catch (err) {
      lastError = err;
      fs.rmSync(dstDir, { recursive: true, force: true });
    }
  }
  const err = lastError || new Error("LevelDB snapshot did not stabilize");
  throw err;
}

function copyDir(srcDir, dstDir) {
  fs.mkdirSync(dstDir, { recursive: true });
  for (const name of fs.readdirSync(srcDir)) {
    const from = path.join(srcDir, name);
    const to = path.join(dstDir, name);
    const stat = fs.statSync(from);
    if (stat.isDirectory()) copyDir(from, to);
    else fs.copyFileSync(from, to);
  }
}

module.exports = {
  snapshotLevelDb,
  copyDir,
};
