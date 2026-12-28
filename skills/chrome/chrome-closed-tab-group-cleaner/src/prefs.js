"use strict";

const fs = require("fs");

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function savedTabGroupsSyncEnabled(preferencesPath) {
  if (!fs.existsSync(preferencesPath)) return false;
  const prefs = readJson(preferencesPath);
  const sync = prefs.sync || {};
  if (sync.saved_tab_groups === true) return true;
  const selected = sync.selected_types_per_account || {};
  for (const value of Object.values(selected)) {
    if (value && value["sync.saved_tab_groups"] === true) return true;
  }
  const status = sync.data_type_status_for_sync_to_signin || {};
  if (status.saved_tab_group === true && sync.saved_tab_groups !== false) {
    const anySelected = Object.values(selected).some(
      (value) => value && Object.prototype.hasOwnProperty.call(value, "sync.saved_tab_groups")
    );
    if (!anySelected) return true;
  }
  return false;
}

module.exports = {
  savedTabGroupsSyncEnabled,
};
