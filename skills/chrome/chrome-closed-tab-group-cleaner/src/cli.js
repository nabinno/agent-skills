"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const {
  defaultUserDataDir,
  listProfileDirs,
  profilePaths,
} = require("./paths");
const { profileIsUnloaded } = require("./lock");
const { snapshotLevelDb, copyDir } = require("./snapshot");
const { savedTabGroupsSyncEnabled } = require("./prefs");
const { readOpenSavedGroupIds } = require("./session");
const { readStore, deleteKeys } = require("./store");
const { buildPlan, keysToDelete } = require("./plan");

function usage() {
  return `Usage:
  chrome-closed-tab-group-cleaner list [--user-data DIR] [--profile DIR] [--json]
  chrome-closed-tab-group-cleaner delete [--user-data DIR] [--profile DIR] [--apply] [--json]
                                 [--allow-sync] [--backup-dir DIR]

list    Show saved tab groups. Closed groups are those absent from the latest Session file.
delete  Dry-run by default. Pass --apply to delete closed groups from an unloaded profile.

The target Chrome profile must be closed before --apply. Saved Tab Groups sync must be off
unless --allow-sync is set. Open groups recorded in the latest Session file are kept.`;
}

function parseArgs(argv) {
  const args = {
    command: argv[0] || "",
    userData: null,
    profile: null,
    json: false,
    apply: false,
    allowSync: false,
    backupDir: null,
    help: argv.includes("-h") || argv.includes("--help") || argv.length === 0,
  };
  for (let i = 1; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--json") args.json = true;
    else if (token === "--apply") args.apply = true;
    else if (token === "--allow-sync") args.allowSync = true;
    else if (token === "--user-data") args.userData = argv[++i];
    else if (token === "--profile") args.profile = argv[++i];
    else if (token === "--backup-dir") args.backupDir = argv[++i];
    else throw new Error(`unknown argument: ${token}`);
  }
  return args;
}

function stamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

async function inspectProfile(userDataDir, profileDir) {
  const paths = profilePaths(userDataDir, profileDir);
  const unloaded = profileIsUnloaded(paths.lock);
  const syncOn = savedTabGroupsSyncEnabled(paths.preferences);
  let session;
  try {
    session = readOpenSavedGroupIds(paths.sessions);
  } catch (err) {
    session = { ok: false, ids: new Set(), file: null, error: err.message };
  }

  let snapshotDir = null;
  let store;
  try {
    const leveldbDir = unloaded ? paths.leveldb : snapshotLevelDb(paths.leveldb);
    if (!unloaded) snapshotDir = leveldbDir;
    store = await readStore(leveldbDir);
  } catch (err) {
    if (!unloaded) {
      throw new Error(
        `could not read saved groups while the profile is open (${err.message}). Close the profile window and retry`
      );
    }
    throw err;
  } finally {
    if (snapshotDir) fs.rmSync(snapshotDir, { recursive: true, force: true });
  }

  const openIds = session.ok ? session.ids : new Set();
  const plan = session.ok
    ? buildPlan(store.records, openIds)
    : {
        groups: store.records.filter((r) => r.parsed && r.parsed.kind === "group"),
        tabs: store.records.filter((r) => r.parsed && r.parsed.kind === "tab"),
        closedGroups: [],
        closedTabs: [],
        orphanTabs: [],
        keptGroupIds: [],
        deleteIds: [],
      };
  return {
    profileDir,
    unloaded,
    syncOn,
    sessionOk: session.ok,
    sessionFile: session.file,
    sessionError: session.error || null,
    store,
    plan,
    paths,
  };
}

function summarize(info) {
  return {
    profile: info.profileDir,
    unloaded: info.unloaded,
    savedTabGroupsSync: info.syncOn,
    sessionReadable: info.sessionOk,
    groups: info.plan.groups.length,
    tabs: info.plan.tabs.length,
    closedGroups: info.plan.closedGroups.map((g) => ({
      id: g.parsed.guid,
      title: g.parsed.title,
    })),
    keptOpenGroups: info.plan.keptGroupIds,
    orphanTabs: info.plan.orphanTabs.length,
    deleteIds: info.plan.deleteIds.length,
  };
}

function printHuman(rows) {
  for (const row of rows) {
    console.log(`Profile ${row.profile}`);
    console.log(`  loaded: ${row.unloaded ? "no" : "yes"}`);
    console.log(`  saved tab groups sync: ${row.savedTabGroupsSync ? "on" : "off"}`);
    console.log(`  session readable: ${row.sessionReadable ? "yes" : "no"}`);
    console.log(`  saved groups: ${row.groups}  tabs: ${row.tabs}`);
    if (!row.sessionReadable) {
      console.log("  closed groups: unknown (close the profile to classify and delete)");
    } else {
      console.log(`  closed groups: ${row.closedGroups.length}  orphan tabs: ${row.orphanTabs}`);
    }
    if (row.sessionReadable) {
      for (const group of row.closedGroups) {
        const title = group.title || "(untitled)";
        console.log(`    - ${title}  ${group.id}`);
      }
    }
  }
}

async function backupProfile(info, backupRoot) {
  const dest = path.join(backupRoot, info.profileDir.replace(/[\\/]/g, "_"));
  fs.mkdirSync(dest, { recursive: true });
  copyDir(info.paths.leveldb, path.join(dest, "LevelDB"));
  if (fs.existsSync(info.paths.preferences)) {
    fs.copyFileSync(info.paths.preferences, path.join(dest, "Preferences"));
  }
  return dest;
}

async function applyDelete(info, options) {
  if (!info.unloaded) {
    throw new Error(`${info.profileDir}: close this Chrome profile before deleting`);
  }
  if (info.syncOn && !options.allowSync) {
    throw new Error(
      `${info.profileDir}: Saved Tab Groups sync is on; turn it off or pass --allow-sync`
    );
  }
  if (!info.sessionOk) {
    throw new Error(
      `${info.profileDir}: latest Session file is unreadable; refusing to guess which groups are open`
    );
  }
  const backupRoot =
    options.backupDir ||
    path.join(os.homedir(), ".cache", "chrome-closed-tab-group-cleaner", stamp());
  const backupPath = await backupProfile(info, backupRoot);
  const keys = keysToDelete(info.store.records, info.store.metaKeysById, info.plan.deleteIds);
  await deleteKeys(info.paths.leveldb, keys);
  const after = await readStore(info.paths.leveldb);
  return {
    backupPath,
    deletedKeys: keys.length,
    remainingGroups: after.records.filter((r) => r.parsed && r.parsed.kind === "group").length,
    remainingTabs: after.records.filter((r) => r.parsed && r.parsed.kind === "tab").length,
  };
}

async function main(argv) {
  let args;
  try {
    args = parseArgs(argv);
  } catch (err) {
    console.error(err.message);
    console.error(usage());
    return 1;
  }
  if (args.help || (args.command !== "list" && args.command !== "delete")) {
    console.log(usage());
    return args.help ? 0 : 1;
  }

  const userDataDir = args.userData || defaultUserDataDir();
  if (!fs.existsSync(userDataDir)) {
    console.error(`Chrome user data directory not found: ${userDataDir}`);
    return 1;
  }
  const profiles = args.profile ? [args.profile] : listProfileDirs(userDataDir);
  const reports = [];
  let exitCode = 0;

  for (const profileDir of profiles) {
    try {
      const info = await inspectProfile(userDataDir, profileDir);
      const row = summarize(info);
      if (args.command === "delete") {
        row.dryRun = !args.apply;
        if (args.apply) {
          row.result = await applyDelete(info, args);
        }
      }
      reports.push(row);
    } catch (err) {
      exitCode = 1;
      reports.push({ profile: profileDir, error: err.message });
    }
  }

  if (args.json) console.log(JSON.stringify(reports, null, 2));
  else {
    printHuman(reports.filter((r) => !r.error));
    for (const row of reports) {
      if (row.error) console.error(`${row.profile}: ${row.error}`);
      if (row.result) {
        console.log(
          `Deleted ${row.result.deletedKeys} keys in ${row.profile}; backup: ${row.result.backupPath}`
        );
      } else if (args.command === "delete" && !args.apply && !row.error) {
        console.log(`Dry-run for ${row.profile}: ${row.deleteIds} records would be deleted`);
      }
    }
  }
  return exitCode;
}

module.exports = { main, parseArgs };
