const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const vm = require("node:vm");

test("brief view builds, displays citations, asks, then clears stale answers on deselection", async () => {
  class Field {
    children = [];
    querySelectorAll() { return []; }
    append(...items) { this.children.push(...items); }
    prepend(item) { this.children.unshift(item); }
    replaceChildren() { this.children = []; }
  }
  const ids = [...readFileSync("brief.html", "utf8").matchAll(/ id="([^"]+)"/g)];
  const ui = Object.fromEntries(ids.map(m => [m[1], new Field()]));
  const page = { id: "doc", page: 2, method: "text", name: "one.pdf", text: "Advance paid." };
  const context = {

    URLSearchParams, location: { search: "?id=demo" }, window: { addEventListener() {} },
    document: { getElementById: id => ui[id], createElement: () => new Field() },
    fetch: async path => {
      if (path === "/api/cases/demo") return Response.json({ title: "Test", court: "High Court",
        files: [{ name: "one.pdf", id: "doc" }] });
      if (path.endsWith("/notebook")) return Response.json({ latest:0, record:null });
      if (path.endsWith("/review")) return Response.json(null);
      if (path.endsWith("/doc/extract")) return Response.json({ total: 1,
        pages: [{ readable: true, number: 1, method: "text" }] });
      assert.equal(path, "/api/cases/demo/brief");
      return Response.json({ review: { files: [], links: [], conflicts: [], missing: [] }, mode: "local", quotes: [page], timeline: [], totalEvents: 0 });
    }
  };
  vm.runInNewContext(readFileSync("review.js","utf8") + "\n" + readFileSync("brief.js","utf8"), context);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(ui.court.selectedIndex, 1);
  await ui.build.onclick();
  assert.equal(ui.ask.disabled, false);
  assert.match(ui.summary.children[0].children[0].textContent, /PDF p. 2/);
  ui.question.value = "advance";
  await ui.query.onsubmit({ preventDefault() {} });
  assert.equal(ui.answers.children.length, 1);
  const checkbox = ui.bundle.children[0].children[0];
  checkbox.checked = false;
  checkbox.onchange();
  assert.equal(ui.build.disabled, true);
  assert.equal(ui.answers.children.length, 0);
  assert.equal(ui.download.disabled, true);
});
