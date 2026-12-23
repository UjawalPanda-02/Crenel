"use strict";

const { randomUUID, randomBytes } = require("node:crypto");
const { extract, selectEvidence } = require("./processor");
const { passages, shortlist, timeline } = require("./evidence");
const { validateNotebook } = require("./ledger");
const { analyse } = require("./intelligence");
const maximum = 5 * 1024 * 1024;
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
function reject(status) { throw Object.assign(new Error("Invalid request"), { status }); }
async function read(req, limit) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) reject(413);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
function clean(text, max = 120) {
  if (typeof text !== "string" || !text.trim() || text.length > max || /[\x00-\x1f]/.test(text)) reject(400);
  return text.trim();
}
function validate(input, id) {
  if (!input || !["Active", "Closed"].includes(input.status)) reject(400);
  const { hearing, status } = input;
  if (hearing !== "" && (typeof hearing !== "string" || !/^\d{4}-\d\d-\d\d$/.test(hearing)
    || !Number.isFinite(Date.parse(hearing)) || new Date(hearing).toISOString().slice(0,10) !== hearing)) reject(400);
  return { id, title: clean(input.title), reference: clean(input.reference, 60).toUpperCase(),
    court: clean(input.court), hearing, status };
}

// Extraction results belong to the active advocate session.
function sourceManifest(matter, files, cache = new Map()) {
  return { caseId: matter.id, sources: files.map(({ id, name }) =>
    ({ documentId: id, name, state: cache.has(id) ? "processed" : "awaiting-extraction",
      pages: cache.get(id)?.pages.map(({ number, method }) => ({ number, method })) || [] })) };
}

function workspace(store, now) {
  const grants = new Map();
  const cache = new Map();
  function revokeAll() { grants.clear(); cache.clear(); }
  async function route(req, path, valid, finish) {
    const json = (body, status = 200) => finish(status, { "Content-Type": "application/json" }, JSON.stringify(body));
    const parts = path.split("/").slice(2);
    const [resource, id, action, fid, operation] = parts;
    const get = req.method === "GET";
    const post = req.method === "POST";
    const client = resource === "client";
    const token = req.headers.authorization?.match(/^Bearer ([a-f0-9]{48})$/)?.[1];
    const grant = grants.get(token);
    const allowed = () => client ? get && grant && grants.get(token) === grant && grant.until > now() : valid();
    if (!allowed()) reject(401);
    if (!get && !post) reject(405);
    if (client && parts.length !== 1 && !(parts.length === 3 && id === "files" && uuid.test(action))) reject(404);
    if (!client && resource !== "cases") reject(404);
    const mid = client ? grant.id : id;
    if (parts.length === 1 && !client && get) return json(await store.list());
    if (mid !== undefined && !uuid.test(mid)) reject(404);
    const matter = mid ? await store.get(mid) : null;
    if (mid && !matter) reject(404);
    if (post && !client && parts.length <= 2) {
      if (req.headers["content-type"] !== "application/json") reject(415);
      let input;
      const bytes = await read(req, 4096);
      try { input = JSON.parse(bytes.toString()); } catch { reject(400); }
      const row = validate(input, mid || randomUUID());
      if (!allowed()) reject(401);
      await store.save(row, !!mid);
      return json(row, mid ? 200 : 201);
    }
    if (!matter) reject(404);
    if (get && (client ? parts.length === 1 : parts.length === 2 || (parts.length === 3 && action === "sources"))) {
      const files = await store.files(mid);
      if (!allowed()) reject(401);
      if (action === "sources") return json(sourceManifest(matter, files, cache));
      if (client) return json({ ...matter, remainingMs: grant.until - now(), files: files.filter(f => f.shared === 1) });
      return json({ ...matter, files });
    }
    if (!client && action === "notebook" && parts.length <= 4) {
      if (fid !== undefined && (!get || !/^[1-9][0-9]{0,8}$/.test(fid))) reject(400);
      const revisions = await store.revisions(mid);
      const latest = revisions[0]?.version ?? 0;
      if (get) {
        const version = fid ? Number(fid) : latest;
        const record = version ? await store.notebook(mid, version) : null;
        if (!allowed()) reject(401);
        if (version && !record) reject(404);
        return json({ latest, revisions, record });
      }
      const bytes = await read(req, 512 * 1024);
      let input;
      try { input = JSON.parse(bytes.toString()); } catch { reject(400); }
      const payload = validateNotebook(input, await store.files(mid));
      if (!allowed()) reject(401);
      if (input.version !== latest) reject(409);
      const record = { matter: mid, version: latest + 1, saved: new Date(now()).toISOString(), payload };
      await store.append(record);
      return json({ latest: record.version, revisions: [{version: record.version, saved: record.saved}, ...revisions].slice(0, 100), record }, 201);
    }
    if (!client && parts.length === 3 && action === "review") {
      if (get) {
        const previous = await store.review(mid);
        if (!allowed()) reject(401);
        return json(previous);
      }
      const bytes = await read(req, 8192);
      let input;
      try { input = JSON.parse(bytes.toString()); } catch { reject(400); }
      if (!Array.isArray(input?.ids) || !input.ids.length || input.ids.length > 8 ||
          new Set(input.ids).size !== input.ids.length ||
          !Array.isArray(input.checks) || input.checks.length !== 4 || input.checks.some(v => typeof v !== "boolean") ||
          !["", "Useful", "Needs work", "Incorrect"].includes(input.rating) ||
          typeof input.feedback !== "string" || input.feedback.length > 800) reject(400);
      const files = await store.files(mid);
      const selected = input.ids.map(key => {
        const source = files.find(f => f.id === key);
        if (!source || cache.get(key)?.matter !== mid) reject(409);
        return { id: source.id, name: source.name };
      });
      if (!allowed()) reject(401);
      const snapshot = { files: selected, checks: input.checks, rating: input.rating,
        feedback: input.feedback, saved: new Date(now()).toISOString() };
      await store.saveReview(mid, snapshot);
      return json(snapshot);
    }
    if (post && parts.length === 3 && action === "brief") {
      const input = await read(req, 4096);
      let body;
      try { body = JSON.parse(input); } catch { reject(400); }
      if (!Array.isArray(body?.ids) || !body.ids.length || body.ids.length > 8 ||
          new Set(body.ids).size !== body.ids.length) reject(400);
      const docs = body.ids.map(key => {
        const doc = cache.get(key);
        if (!doc || doc.matter !== mid) reject(409);
        return doc;
      });
      if (!allowed()) reject(401);
      const question = body.question ? clean(body.question, 300) : "";
      const rows = passages(docs);
      const ranked = shortlist(rows, question);
      const selected = await selectEvidence(ranked, question);
      if (!allowed()) reject(401);
      const events = question ? [] : timeline(rows);
      return json({
        review: question ? undefined : analyse(rows, docs),
        mode: selected ? "model" : "local",
        quotes: selected || ranked.slice(0, 5),
        timeline: events.slice(0, 150), totalEvents: events.length
      });
    }
    if (post && parts.length === 3 && ["invite", "revoke"].includes(action)) {
      if (!allowed()) reject(401);
      for (const [key, value] of grants) if (value.id === mid || value.until <= now()) grants.delete(key);
      if (action === "revoke") return json({ revoked: true });
      const code = randomBytes(24).toString("hex");
      grants.set(code, { id: mid, until: now() + 15 * 60000 });
      return json({ code });
    }
    if (!client && action !== "files") reject(404);
    if (post && parts.length === 3) {
      if (req.headers["content-type"] !== "application/pdf") reject(415);
      let name;
      try { name = decodeURIComponent(req.headers["x-file-name"]); } catch { reject(400); }
      if (!/\.pdf$/i.test(clean(name)) || /[\\/]/.test(name)) reject(400);
      const bytes = await read(req, maximum);
      if (!bytes.subarray(0, 5).equals(Buffer.from("%PDF-")) || !bytes.subarray(-1024).includes("%%EOF")) reject(415);
      if (!allowed()) reject(401);
      const file = { id: randomUUID(), matter: mid, name, shared: 0 };
      await store.add({ ...file, data: bytes.toString("base64") });
      return json(file, 201);
    }
    const fileId = client ? action : fid;
    if (!uuid.test(fileId)) reject(404);
    const file = await store.file(mid, fileId);
    if (!allowed()) reject(401);
    if (!file || (client && !file.shared)) reject(404);
    if (get && parts.length === (client ? 3 : 4)) {
      return finish(200, { "Content-Type": "application/pdf", "Content-Disposition": "inline; filename=case.pdf" },
        Buffer.from(file.data, "base64"));
    }
    if (post && parts.length === 5 && ["extract", "scan"].includes(operation)) {
      const result = await extract(Buffer.from(file.data, "base64"), operation === "scan");
      if (!allowed()) reject(401);
      cache.delete(fid);
      if (cache.size >= 8) cache.delete(cache.keys().next().value);
      cache.set(fid, { ...result, matter: mid, name: file.name, id: fid });
      return json({ total: result.total, pages: result.pages.map(({ number, method, text, truncated }) =>
        ({ number, method, readable: !!text, truncated })) });
    }
    if (post && parts.length === 5 && ["share", "hide"].includes(operation)) {
      await store.share(mid, fid, Number(operation === "share"));
      return json({ ok: true });
    }
    reject(404);
  }
  return { route, revokeAll };
}
module.exports = { workspace, validate, sourceManifest };
