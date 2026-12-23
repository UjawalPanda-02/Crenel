"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { mkdtempSync, rmSync } = require("node:fs");
const { join } = require("node:path");
const { tmpdir } = require("node:os");
const { createPortal } = require("./server");
const { sqlite, supabase } = require("./store");

const sample = { title: "A v B", reference: "cs 2", court: "Guntur", hearing: "2027-01-12", status: "Active" };
const pdf = Buffer.from("%PDF-1.4\nsynthetic test bytes\n%%EOF");

async function setup(t) {
  let clock = 0, code;
  const store = sqlite(":memory:");
  t.after(() => store.close());
  const handler = createPortal(c => { code = c; }, () => clock, store).listeners("request")[0];
  async function request(path, options = {}) {
    const { body, cookie, token, origin = "http://127.0.0.1:8418", name = "test.pdf" } = options;
    const type = Buffer.isBuffer(body) ? "application/pdf" : typeof body === "string"
      ? "application/x-www-form-urlencoded" : "application/json";
    const req = {
      socket: { localPort: 8418 }, method: body === undefined ? "GET" : "POST", url: path,
      headers: { host: "127.0.0.1:8418", origin, cookie, authorization: "Bearer " + token,
        "content-type": type, "x-file-name": encodeURIComponent(name) },
      async *[Symbol.asyncIterator]() {
        yield Buffer.from(type === "application/json" ? JSON.stringify(body) : body);
      }
    };
    const result = { headers: new Headers() };
    await handler(req, {
      setHeader: (k,v) => result.headers.set(k,v),
      writeHead(status, headers) { result.status = status; result.type = headers["Content-Type"]; },
      end(data) { result.data = result.type === "application/json" ? JSON.parse(data) : data; }
    });
    return result;
  }
  const login = await request("/login", { body: "code=" + code });
  const cookie = login.headers.get("set-cookie").split(";")[0];
  const advocate = (path, body, extra) => request("/api/cases" + path, { cookie, body, ...extra });
  const create = async (reference = "CS 2") => "/" + (await advocate("", { ...sample, reference })).data.id;
  return { advocate, request, create, logout: () => request("/logout", { cookie, body: "" }),
    tick: ms => { clock += ms; } };
}

test("session, same-origin checks and case validation", async t => {
  const { advocate, request, create } = await setup(t);
  assert.equal((await request("/api/cases")).status, 401);
  assert.equal((await advocate("", sample, { origin: "https://example.org" })).status, 403);
  assert.equal((await advocate("", { ...sample, hearing: "2027-02-29" })).status, 400);
  assert.equal((await advocate("", { ...sample, court: " " })).status, 400);
  const path = await create();
  assert.equal((await advocate("", sample)).status, 409);
  assert.equal((await advocate(path, { ...sample, status: "Closed" })).data.status, "Closed");
  assert.equal((await advocate("")).data[0].status, "Closed");
});

test("uploads reject oversized, malformed and path-like files", async t => {
  const { advocate, create } = await setup(t);
  const path = await create() + "/files";
  assert.equal((await advocate(path, Buffer.alloc(5242881))).status, 413);
  assert.equal((await advocate(path, Buffer.from("no"))).status, 415);
  assert.equal((await advocate(path, pdf, { name: "../receipt.pdf" })).status, 400);
});

test("PDF bytes round trip, source manifest excludes content and files cannot cross cases", async t => {
  const { advocate, create } = await setup(t);
  const a = await create(), b = await create("CS 3");
  const upload = await advocate(a + "/files", pdf, { name: "రసీదు.pdf" });
  assert.equal(upload.status, 201);
  const path = "/files/" + upload.data.id;
  assert.deepEqual((await advocate(a + path)).data, pdf);
  assert.equal((await advocate(b + path)).status, 404);
  const manifest = (await advocate(a + "/sources")).data;
  assert.deepEqual(manifest.sources, [{ documentId: upload.data.id, name: "రసీదు.pdf", state: "awaiting-extraction", pages: [] }]);
});

test("client can read only explicitly shared files for the invited case", async t => {
  const { advocate, request, create } = await setup(t);
  const a = await create(), b = await create("CS 3");
  const file = "/files/" + (await advocate(a + "/files", pdf)).data.id;
  const other = "/files/" + (await advocate(b + "/files", pdf)).data.id;
  const token = (await advocate(a + "/invite", {})).data.code;
  const view = path => request("/api/client" + path, { token });
  assert.deepEqual((await view("")).data.files, []);
  assert.equal((await view(file)).status, 404);
  await advocate(a + file + "/share", {});
  await advocate(b + other + "/share", {});
  assert.equal((await view("")).data.files.length, 1);
  assert.deepEqual((await view(file)).data, pdf);
  assert.equal((await view(other)).status, 404);
  assert.equal((await request("/api/client", { token, body: sample })).status, 401);
  assert.equal((await request("/api/cases", { token })).status, 401);
  await advocate(a + file + "/hide", {});
  assert.equal((await view(file)).status, 404);
});

test("invite rotation, revocation, expiry and logout invalidate access", async t => {
  const { advocate, request, create, tick, logout } = await setup(t);
  const path = await create();
  const issue = async () => (await advocate(path + "/invite", {})).data.code;
  const status = async token => (await request("/api/client", { token })).status;
  const first = await issue(), second = await issue();
  assert.equal(await status(first), 401);
  assert.equal(await status(second), 200);
  await advocate(path + "/revoke", {});
  assert.equal(await status(second), 401);
  const third = await issue();
  tick(900001);
  assert.equal(await status(third), 401);
  const last = await issue();
  await logout();
  assert.equal(await status(last), 401);
});

test("SQLite case and PDF survive reopening the database", t => {
  const dir = mkdtempSync(join(tmpdir(), "vs-test-"));
  const path = join(dir, "demo.sqlite");
  let db = sqlite(path);
  t.after(() => { db.close(); rmSync(dir, { recursive: true }); });
  db.save({ ...sample, id: "1" }, false);
  db.add({ id: "2", matter: "1", shared: 0, name: "a.pdf", data: pdf.toString("base64") });
  db.saveReview("1", { feedback: "Saved locally" });
  db.close();
  db = sqlite(path);
  assert.equal(db.review("1").feedback, "Saved locally");
  assert.equal(db.get("1").title, sample.title);
  assert.equal(db.file("1", "2").data, pdf.toString("base64"));
});

test("Supabase adapter filters by case and fetches metadata separately", async () => {
  const calls = [];
  const db = supabase("https://demo.supabase.co", "placeholder", async (url, init) => {
    calls.push({ url, init });
    return new Response("[]");
  });
  await db.files("a");
  await db.share("a", "b", 1);
  assert.match(calls[0].url, /select=id,name,shared&matter=eq.a$/);
  assert.match(calls[1].url, /matter=eq.a&id=eq.b$/);
  assert.equal(calls[1].init.method, "PATCH");
  assert.deepEqual(JSON.parse(calls[1].init.body), { shared: 1 });
});
test("brief rejects client access and uncached files", async t => {
  const { advocate, create, request } = await setup(t);
  const path = await create();
  const token = (await advocate(path + "/invite", {})).data.code;
  const fid = (await advocate(path + "/files", pdf)).data.id;
  assert.equal((await advocate(path + "/brief", { ids: [fid] })).status, 409);
  assert.equal((await request("/api/client/brief", { token, body: { ids: [fid] } })).status, 401);
  assert.equal((await request("/api/client/files/" + fid + "/extract", { token })).status, 404);
});

test("real PDF upload, extraction, summary, timeline, question and isolation", { skip: !process.env.VS_PYTHON }, async t => {
  const { advocate, create } = await setup(t);
  const path = await create(), other = await create("CS 4");
  const file = await advocate(path + "/files", require("./demo").demoPdf());
  const fid = file.data.id;
  const result = await advocate(path + "/files/" + fid + "/extract", {});
  assert.equal(result.status, 200);
  assert.equal(result.data.total, 2);
  const body = { ids: [fid] };
  const brief = await advocate(path + "/brief", body);
  assert.equal(brief.status, 200);
  assert.deepEqual(brief.data.timeline.map(r => r.date), ["2026-02-12", "2026-04-20"]);
  assert.equal(brief.data.quotes.length, 2);
  assert.equal((await advocate(other + "/brief", body)).status, 409);
  const answer = await advocate(path + "/brief", { ...body, question: "Who disputed the advance?" });
  assert.equal(answer.data.quotes[0].page, 2);
  assert.equal((await advocate(path + "/sources")).data.sources[0].pages.length, 2);
});
test("guided review works without Python and updates its evidence after adding the receipt", async t => {
  const { advocate, create, request } = await setup(t);
  const demo = await advocate("/demo", {});
  assert.equal(demo.status, 201);
  const path = "/" + demo.data.id;
  const files = (await advocate(path)).data.files;
  assert.equal(files.length, 3);
  const ids = files.filter(f => f.name !== "Receipt.pdf").map(f => f.id);
  for (const file of files) {
    const read = await advocate(path + "/files/" + file.id + "/extract", {});
    assert.equal(read.data.pages[0].method, "sample");
    assert.equal(file.shared, 0);
  }
  const { review } = (await advocate(path + "/brief", { ids })).data;
  assert.deepEqual(review.missing, ["Receipt"]);
  assert.equal(review.conflicts[0].difference, 5000000);
  assert.equal(review.conflicts[0].entries.length, 2);
  assert.ok(review.links.some(link => link.label === "Topic · Advance" && link.sources.length === 2));
  const saved = { ids, checks: [true, true, false, false], rating: "Useful", feedback: "Private feedback" };
  assert.equal((await advocate(path + "/review", saved)).status, 200);
  const baseline = (await advocate(path + "/review")).data;
  assert.deepEqual(baseline.checks, saved.checks);
  assert.equal(baseline.feedback, saved.feedback);
  const full = (await advocate(path + "/brief", { ids: files.map(f => f.id) })).data.review;
  assert.equal(full.conflicts[0].entries.length, 3);
  assert.deepEqual(full.missing, []);
  assert.match(require("./review").compareBundles(baseline, full.files), /Added to review: Receipt.pdf/);
  assert.equal((await advocate(path + "/review", { ...saved, rating: "bad" })).status, 400);
  const other = await create("other");
  assert.equal((await advocate(other + "/review", saved)).status, 409);
  assert.equal((await advocate(other + "/review")).data, null);
  const token = (await advocate(path + "/invite", {})).data.code;
  assert.equal((await request("/api/client/review", { token })).status, 404);
  assert.equal((await request("/api/cases" + path + "/review", { token })).status, 401);
  assert.ok(!JSON.stringify((await request("/api/client", { token })).data).includes(saved.feedback));
});
