const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const { readFileSync } = require("node:fs");

function dashboard(saved = new Map()) {
  const html = readFileSync("dashboard.html", "utf8");
  const fields = Object.fromEntries([...html.matchAll(/ id="([^"]+)"/g)]
    .map(match => [match[1], { addEventListener() {} }]));
  const matter = { textContent: html.match(/class="matter"[^>]*>([\s\S]*?)<\/a>/)[1] };
  const tasks = [...html.matchAll(/type="checkbox"/g)].map(() => ({}));
  const document = {
    documentElement: { hasAttribute: () => false },
    getElementById: id => fields[id],
    querySelector: () => matter,
    querySelectorAll: () => tasks
  };
  const sessionStorage = { getItem: k => saved.get(k), setItem: (k, v) => saved.set(k, v) };
  vm.runInNewContext(readFileSync("portal.js", "utf8"), { document, sessionStorage });
  return { fields, matter, tasks };
}

test("case filter handles party, case ID, court and no matches", () => {
  const { fields, matter } = dashboard();
  for (const value of ["absent", "MEHTA", "42/2026", "guntur", ""]) {
    fields.filter.oninput({ target: { value } });
    assert.equal(matter.hidden, value === "absent");
    assert.equal(fields.empty.hidden, !matter.hidden);
  }
});

test("task count follows checks and survives navigation", () => {
  const saved = new Map();
  const { tasks, fields } = dashboard(saved);
  assert.equal(fields.remaining.textContent, "03");
  tasks[0].checked = true;
  tasks[0].onchange();
  assert.equal(dashboard(saved).fields.remaining.textContent, "02");
});
