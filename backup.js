"use strict";

const { DatabaseSync, backup } = require("node:sqlite");
const { mkdirSync, existsSync } = require("node:fs");
const { join } = require("node:path");

async function snapshot(dir, destination) {
  const source = join(dir, "workspace.sqlite");
  if (!existsSync(source)) throw new Error("No existing workspace database");
  const db = new DatabaseSync(source, { readOnly:true });
  try {
    mkdirSync(destination, { recursive:true, mode:0o700 });
    const file = join(destination, "workspace-" + new Date().toISOString().replace(/[:.]/g, "-") + ".sqlite");
    if (existsSync(file)) throw new Error("Backup already exists");
    await backup(db, file);
    const copy = new DatabaseSync(file, { readOnly:true });
    try {
      if (copy.prepare("PRAGMA integrity_check").get().integrity_check !== "ok") throw new Error("Backup validation failed");
    } finally { copy.close(); }
    return file;
  } finally { db.close(); }
}

if (require.main === module) {
  if (process.env.VS_STORAGE === "supabase") throw new Error("This tool only backs up SQLite");
  const dir = require("./store").storageDirectory();
  snapshot(dir, process.argv[2] || join(dir, "backups")).then(file => console.log("Verified backup", file));
}
module.exports = { snapshot };
