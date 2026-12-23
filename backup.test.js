const test = require("node:test");
const assert = require("node:assert/strict");
const { mkdtempSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { sqlite } = require("./store");
const { snapshot } = require("./backup");

test("reopen and restore the entire workspace including private notes, files and tasks", async t => {
  const dir = mkdtempSync(join(tmpdir(), "vs-backup-"));
  t.after(() => rmSync(dir, { recursive:true }));
  const path = join(dir, "workspace.sqlite");
  const db = sqlite(path);
  db.save({ id:"1", title:"Title", reference:"1", court:"Court", hearing:"", status:"Active" }, false);
  db.add({ id:"2", matter:"1", name:"doc.pdf", shared:0, data:"YQ==" });
  db.append({ matter:"1", version:1, saved:"2026-01-01", payload:{ client:"Name", tasks:[{task:"File"}] } });
  db.saveReview("1", { rating:"Useful" });
  db.close();
  const copy = await snapshot(dir, join(dir, "backups"));
  for (const file of [path, copy]) {
    const reopened = sqlite(file);
    try {
      assert.equal(reopened.get("1").title, "Title");
      assert.equal(reopened.file("1","2").data, "YQ==");
      assert.equal(reopened.notebook("1",1).payload.tasks[0].task, "File");
      assert.equal(reopened.review("1").rating, "Useful");
    } finally { reopened.close(); }
  }
});
