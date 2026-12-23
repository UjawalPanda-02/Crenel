const test = require("node:test");
const assert = require("node:assert/strict");
const { dates, passages, timeline, shortlist } = require("./evidence");
const { selectEvidence } = require("./processor");

const rows = passages([{ id: "abc", name: "example.pdf", pages: [
  { number: 1, text: "On 5 May 2026 the defendant disputed payment.", method: "text" },
  { number: 2, text: "12 ఫిబ్రవరి 2026 నాడు చెల్లింపు జరిగింది.", method: "ocr" }
]}]);

test("calendar validation and Indian date order with Telugu digits", () => {
  assert.deepEqual(dates("31/02/2026 29.02.2024 2026-03-01 ౧౨ ఫిబ్రవరి ౨౦౨౬ 4 Apr, 2025"),
    ["2024-02-29", "2026-03-01", "2026-02-12", "2025-04-04"]);
});

test("chronology preserves physical page and extraction method", () => {
  assert.deepEqual(timeline(rows).map(r => [r.page, r.method]), [[2, "ocr"], [1, "text"]]);
});

test("question matches only supported words in English or Telugu", () => {
  assert.equal(shortlist(rows, "Who disputed payment?")[0].page, 1);
  assert.equal(shortlist(rows, "చెల్లింపు ఎప్పుడు?")[0].page, 2);
  assert.deepEqual(shortlist(rows, "Mortgage?"), []);
});

test("model can only select valid source rows and cannot supply prose or invented citations", async () => {
  const mock = ids => async () => Response.json({ response: JSON.stringify({ ids, text: "invented" }) });
  assert.deepEqual(await selectEvidence(rows, "", "test", mock([1,1])), [rows[1]]);
  assert.equal(await selectEvidence(rows, "", "test", mock([25])), null);
  assert.deepEqual(await selectEvidence(rows, "", "test", mock([])), []);
  assert.equal(await selectEvidence(rows, "", "test", async () => { throw Error(); }), null);
});
test("forced OCR with unavailable Tesseract retains native text and reports fallback",
  { skip: !process.env.VS_PYTHON }, async t => {
    const previous = process.env.VS_TESSERACT;
    t.after(() => {
      if (previous === undefined) delete process.env.VS_TESSERACT;
      else process.env.VS_TESSERACT = previous;
    });
    process.env.VS_TESSERACT = "missing-tesseract-for-test";
    const data = await require("./processor").extract(require("./pdf-fixture").demoPdf(), true);
    assert.equal(data.pages[0].method, "native-fallback");
    assert.match(data.pages[1].text, /disputed/);
  });

test("a corrupt document fails without fabricated pages", { skip: !process.env.VS_PYTHON }, async () => {
  await assert.rejects(require("./processor").extract(Buffer.from("%PDF-1.4\n%%EOF")), { status: 422 });
});
