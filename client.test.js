const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const vm = require("node:vm");

test("client view renders shared files and clears visible data on timeout", async () => {
  const html = readFileSync("client.html", "utf8");
  const fields = Object.fromEntries([...html.matchAll(/ id="([^"]+)"/g)]
    .map(match => [match[1], { reset() {}, replaceChildren() { this.rows = []; }, append(row) { this.rows.push(row); } }]));
  const document = {
    getElementById: id => fields[id],
    createElement: () => ({ append() {} })
  };
  let expire;
  const context = {
    document, URLSearchParams, location: { search: "" }, Headers,
    window: { addEventListener() {} }, clearTimeout() {},
    setTimeout(fn, ms) { assert.equal(ms, 1200); expire = fn; },
    FormData: class { get() { return "test-token"; } },
    fetch: async (path, options) => {
      assert.equal(path, "/api/client");
      assert.equal(options.headers.get("Authorization"), "Bearer test-token");
      return Response.json({ title: "A v B", reference: "42", court: "Guntur",
        status: "Active", remainingMs: 1200, files: [{ id: "one", name: "receipt.pdf" }] });
    }
  };
  vm.runInNewContext(readFileSync("files.js", "utf8"), context);
  fields.entryForm.onsubmit({ preventDefault() {}, target: fields.entryForm });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(fields.title.textContent, "A v B");
  assert.equal(fields.files.rows.length, 1);
  expire();
  assert.equal(fields.files.rows.length, 0);
  assert.equal(fields.summary.hidden, true);
  assert.equal(fields.title.textContent, "Your case");
});
