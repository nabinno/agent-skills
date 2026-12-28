"use strict";

const fs = require("fs");
const { spawnSync } = require("child_process");
const { toWindowsPath } = require("./paths");

function exclusiveOpen(filePath) {
  try {
    const fd = fs.openSync(filePath, "r+");
    fs.closeSync(fd);
    return true;
  } catch {
    return false;
  }
}

function windowsExclusiveOpen(filePath) {
  const winPath = toWindowsPath(filePath).replace(/'/g, "''");
  const script = `
$ErrorActionPreference = 'Stop'
try {
  $fs = [System.IO.File]::Open('${winPath}', 'Open', 'ReadWrite', 'None')
  $fs.Close()
  Write-Output 'OK'
} catch {
  Write-Output 'FAIL'
}
`;
  const result = spawnSync(
    "powershell.exe",
    ["-NoProfile", "-Command", script],
    { encoding: "utf8" }
  );
  return (result.stdout || "").trim().endsWith("OK");
}

function isWsl() {
  if (process.platform !== "linux") return false;
  try {
    return fs.readFileSync("/proc/version", "utf8").toLowerCase().includes("microsoft");
  } catch {
    return false;
  }
}

function profileIsUnloaded(lockPath) {
  if (!fs.existsSync(lockPath)) return true;
  if (process.platform === "win32" || isWsl()) {
    return windowsExclusiveOpen(lockPath);
  }
  return exclusiveOpen(lockPath);
}

module.exports = {
  profileIsUnloaded,
  isWsl,
};
