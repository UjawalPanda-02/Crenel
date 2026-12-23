const test = require("node:test");
const assert = require("node:assert/strict");
const { overview, indiaDate } = require("./dashboard");

test("empty database displays zero cases with no invented deadlines", () => {
  assert.deepEqual(overview([], "2027-01-01"), { active:0, closed:0, hearings:[], matches:[] });
});

test("only open upcoming hearings are counted, using India time", () => {
  const today = indiaDate(new Date("2027-01-01T19:00:00Z"));
  assert.equal(today, "2027-01-02");
  const rows = ["2027-01-03", "2027-01-01", "2027-01-02", "2027-01-04", ""].map((hearing,i) =>
    ({ hearing, title: "Title", reference: "Ref" + i, court: "Court", status: i === 3 ? "Closed" : "Active" }));
  const data = overview(rows, today, "REF2");
  assert.equal(data.active, 4);
  assert.equal(data.closed, 1);
  assert.deepEqual(data.matches, [rows[2]]);
  assert.deepEqual(data.hearings, [rows[2], rows[0]]);
});
