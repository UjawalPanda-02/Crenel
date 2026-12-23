const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const vm = require("node:vm");
const { pages, findPages, reviewNotes } = require("./matter.js");

test("search handles mixed case, whitespace and missing terms", () => {
  assert.deepEqual(findPages("  dEFEndant "), [pages[2]]);
  assert.deepEqual(findPages(" "), pages);
  assert.deepEqual(findPages("missing term"), []);
});

test("search returns the Telugu receipt", () => {
  assert.deepEqual(findPages("రసీదు"), [pages[1]]);
});

test("the example amounts and chronological order match the review", () => {
  const dates = pages.map(p => p.date);
  assert.deepEqual(dates, [...dates].sort());
  const amounts = pages.map(p => Number(p.quote.match(/₹([\d,]+)/)[1].replaceAll(",", "")));
  assert.deepEqual(amounts, [200000, 200000, 150000]);
});

test("export includes each passage and its page", () => {
  const notes = reviewNotes("Reviewed");
  assert.match(notes, /Reviewer status: Reviewed/);
  for (const p of pages) assert.ok(notes.includes(p.title + " · p. " + p.page + "\n" + p.quote));
});

test("review and timeline open sources and preserve the review decision", () => {
  class Element {
    children = [];
    value = "";
    append(...nodes) { this.children.push(...nodes); }
    replaceChildren(...nodes) { this.children = nodes; }
    get lastChild() { return this.children.at(-1); }
    setAttribute(name, value) { this[name] = value; }
    focus() { this.focused = true; }
  }
  const read = name => readFileSync(name, "utf8");
  const ids = [...read("index.html").matchAll(/ id="([^"]+)"/g)];
  const ui = Object.fromEntries(ids.map(match => [match[1], new Element()]));
  const document = { getElementById: id => ui[id], createElement: () => new Element() };
  vm.runInNewContext(read("matter.js") + "\n" + read("app.js"), { document });
  ui.search.value = "రసీదు";
  ui.search.oninput();
  assert.equal(ui.files.children.length, 1);
  ui.files.lastChild.onclick();
  assert.equal(ui.reader.children[1].textContent, "Payment receipt");
  ui.review.lastChild.onclick();
  ui.events.onclick();
  ui.review.lastChild.onclick();
  assert.equal(ui.page.textContent, "Excerpt · p. 7");
  ui.flags.onclick();
  assert.equal(ui.review.lastChild.textContent, "Reopen review");
  ui.review.lastChild.onclick();
  assert.equal(ui.review.lastChild.textContent, "Mark as reviewed");
});
