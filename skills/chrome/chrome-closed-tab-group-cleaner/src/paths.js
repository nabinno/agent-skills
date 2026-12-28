"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");

function exists(p) {
  try {
    fs.accessSync(p);
    return true;
  } catch {
    return false;
  }
}

function windowsUserDataFromWsl() {
  const usersRoot = "/mnt/c/Users";
  if (!exists(usersRoot)) return null;
  const candidates = [];
  for (const name of fs.readdirSync(usersRoot)) {
    if (name === "Public" || name === "Default" || name === "Default User") continue;
    const candidate = path.join(
      usersRoot,
      name,
      "AppData",
      "Local",
      "Google",
      "Chrome",
      "User Data"
    );
    if (exists(candidate)) candidates.push(candidate);
  }
  return candidates[0] || null;
}

function defaultUserDataDir() {
  if (process.env.CHROME_USER_DATA) return process.env.CHROME_USER_DATA;
  if (process.platform === "win32") {
    return path.join(
      process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"),
      "Google",
      "Chrome",
      "User Data"
    );
  }
  if (process.platform === "darwin") {
    return path.join(os.homedir(), "Library", "Application Support", "Google", "Chrome");
  }
  const wsl = windowsUserDataFromWsl();
  if (wsl) return wsl;
  return path.join(os.homedir(), ".config", "google-chrome");
}

function listProfileDirs(userDataDir) {
  const localStatePath = path.join(userDataDir, "Local State");
  const found = new Set();
  if (exists(path.join(userDataDir, "Default"))) found.add("Default");
  for (const name of fs.readdirSync(userDataDir)) {
    if (/^Profile \d+$/.test(name) && exists(path.join(userDataDir, name))) {
      found.add(name);
    }
  }
  if (exists(localStatePath)) {
    try {
      const localState = JSON.parse(fs.readFileSync(localStatePath, "utf8"));
      const cache = localState.profile && localState.profile.info_cache;
      if (cache) {
        for (const dir of Object.keys(cache)) {
          if (exists(path.join(userDataDir, dir))) found.add(dir);
        }
      }
    } catch {
      // Local State can be mid-write; directory scan is enough.
    }
  }
  return [...found].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

function profilePaths(userDataDir, profileDir) {
  const root = path.join(userDataDir, profileDir);
  return {
    root,
    preferences: path.join(root, "Preferences"),
    leveldb: path.join(root, "Sync Data", "LevelDB"),
    sessions: path.join(root, "Sessions"),
    lock: path.join(root, "Sync Data", "LevelDB", "LOCK"),
  };
}

function toWindowsPath(p) {
  if (process.platform === "win32") return p;
  const resolved = path.resolve(p);
  if (resolved.startsWith("/mnt/") && resolved.length > 6 && resolved[6] === "/") {
    const drive = resolved[5].toUpperCase();
    return `${drive}:${resolved.slice(6).replace(/\//g, "\\")}`;
  }
  return resolved;
}

module.exports = {
  defaultUserDataDir,
  listProfileDirs,
  profilePaths,
  toWindowsPath,
  exists,
};
