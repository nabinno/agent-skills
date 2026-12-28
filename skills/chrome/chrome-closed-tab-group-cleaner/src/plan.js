"use strict";

function buildPlan(records, openIds) {
  const groups = [];
  const tabs = [];
  for (const record of records) {
    if (!record.parsed) continue;
    if (record.parsed.kind === "group") groups.push(record);
    else if (record.parsed.kind === "tab") tabs.push(record);
  }

  const groupById = new Map(groups.map((g) => [g.parsed.guid, g]));
  const keptGroupIds = new Set();
  const closedGroups = [];

  for (const group of groups) {
    const guid = group.parsed.guid;
    if (openIds.has(guid)) keptGroupIds.add(guid);
    else closedGroups.push(group);
  }

  const closedTabs = [];
  const orphanTabs = [];
  for (const tab of tabs) {
    const groupGuid = tab.parsed.groupGuid;
    if (keptGroupIds.has(groupGuid) || openIds.has(groupGuid)) continue;
    if (!groupById.has(groupGuid)) orphanTabs.push(tab);
    else closedTabs.push(tab);
  }

  const deleteIds = new Set();
  for (const group of closedGroups) deleteIds.add(group.id);
  for (const tab of closedTabs) deleteIds.add(tab.id);
  for (const tab of orphanTabs) deleteIds.add(tab.id);

  return {
    groups,
    tabs,
    closedGroups,
    closedTabs,
    orphanTabs,
    keptGroupIds: [...keptGroupIds],
    deleteIds: [...deleteIds],
  };
}

function keysToDelete(records, metaKeysById, deleteIds) {
  const keys = [];
  const idSet = new Set(deleteIds);
  for (const record of records) {
    if (idSet.has(record.id)) keys.push(record.key);
  }
  for (const id of idSet) {
    const metaKeys = metaKeysById.get(id) || [];
    keys.push(...metaKeys);
  }
  return [...new Set(keys)];
}

module.exports = {
  buildPlan,
  keysToDelete,
};
