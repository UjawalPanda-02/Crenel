"use strict";

const { DatabaseSync } = require("node:sqlite");
const { mkdirSync } = require("node:fs");
const { join } = require("node:path");

const fields = "id,name,shared";
function sqlite(file) {
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS vs_cases (
      id TEXT PRIMARY KEY, title TEXT NOT NULL, reference TEXT UNIQUE NOT NULL,
      court TEXT NOT NULL, hearing TEXT NOT NULL, status TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS vs_reviews (
      matter TEXT PRIMARY KEY REFERENCES vs_cases(id), payload TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS vs_files (
      id TEXT PRIMARY KEY, matter TEXT NOT NULL REFERENCES vs_cases(id),
      name TEXT NOT NULL, shared INTEGER NOT NULL, data TEXT NOT NULL
    );
  `);
  const query = sql => db.prepare(sql);
  return {
    close: () => db.close(),
    review: id => JSON.parse(query("SELECT payload FROM vs_reviews WHERE matter=?").get(id)?.payload || "null"),
    saveReview: (id, payload) => query("INSERT INTO vs_reviews VALUES (?,?) ON CONFLICT(matter) DO UPDATE SET payload=excluded.payload")
      .run(id, JSON.stringify(payload)),
    list: () => query("SELECT * FROM vs_cases ORDER BY rowid DESC").all(),
    get: id => query("SELECT * FROM vs_cases WHERE id=?").get(id),
    save(row, update) {
      const { id, title, reference, court, hearing, status } = row;
      const sql = update
        ? "UPDATE vs_cases SET title=?,reference=?,court=?,hearing=?,status=? WHERE id=?"
        : "INSERT INTO vs_cases (title,reference,court,hearing,status,id) VALUES (?,?,?,?,?,?)";
      try { query(sql).run(title, reference, court, hearing, status, id); }
      catch (err) {
        if (err.errcode === 2067) err.status = 409;
        throw err;
      }
    },
    files: id => query("SELECT " + fields + " FROM vs_files WHERE matter=?").all(id),
    file: (id, fid) => query("SELECT * FROM vs_files WHERE matter=? AND id=?").get(id, fid),
    add: f => query("INSERT INTO vs_files VALUES (?,?,?,?,?)").run(f.id, f.matter, f.name, f.shared, f.data),
    share: (id, fid, flag) => query("UPDATE vs_files SET shared=? WHERE matter=? AND id=?").run(flag, id, fid)
  };
}

function supabase(url, key, request = fetch) {
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) || !key) {
    throw new Error("Configure SUPABASE_URL and a server-only SUPABASE_SECRET_KEY");
  }
  async function call(path, method = "GET", body) {
    const response = await request(url + "/rest/v1/vs_" + path, {
      method, headers: { ...(path === "reviews" ? { Prefer: "resolution=merge-duplicates" } : {}), apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify(body), redirect: "error", signal: AbortSignal.timeout(15000)
    });
    if (!response.ok) throw Object.assign(new Error("Storage request failed"), { status: response.status });
    if (method === "GET") return response.json();
  }
  return {
    close() {},
    review: async id => (await call("reviews?select=payload&matter=eq." + id))[0]?.payload || null,
    saveReview: (matter, payload) => call("reviews", "POST", { matter, payload }),
    list: () => call("cases?order=reference.asc"),
    get: async id => (await call("cases?id=eq." + id))[0],
    save: (row, update) => update ? call("cases?id=eq." + row.id, "PATCH", row) : call("cases", "POST", row),
    files: id => call("files?select=" + fields + "&matter=eq." + id),
    file: async (id, fid) => (await call("files?matter=eq." + id + "&id=eq." + fid))[0],
    add: f => call("files", "POST", f),
    share: (id, fid, shared) => call("files?matter=eq." + id + "&id=eq." + fid, "PATCH", { shared })
  };
}

function openStore() {
  if (process.env.VS_STORAGE === "supabase") {
    return supabase(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY);
  }
  const dir = join(__dirname, ".local");
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  return sqlite(join(dir, "workspace.sqlite"));
}
module.exports = { sqlite, supabase, openStore };
