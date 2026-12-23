"use strict";

const el = id => document.getElementById(id);
const client = !!el("entryForm");
const details = el("details");
const id = new URLSearchParams(location.search).get("id");
const base = client ? "/api/client" : "/api/cases" + (id ? "/" + encodeURIComponent(id) : "");
let token = "";
let preview;
let generation = 0;
let expiryTimer;

function clearViewer() {
  generation++;
  if (preview) URL.revokeObjectURL(preview);
  preview = null;
  el("viewer").replaceChildren();
}
function leave() {
  clearTimeout(expiryTimer);
  clearViewer();
  token = "";
  el("summary").hidden = true;
  el("entryForm").hidden = false;
  el("entryForm").reset();
  el("files").replaceChildren();
  el("title").textContent = "Your case";
  el("info").textContent = el("date").textContent = el("message").textContent = "";
}
async function request(path = "", options = {}) {
  const headers = new Headers(options.headers);
  if (client) headers.set("Authorization", "Bearer " + token);
  const response = await fetch(base + path, { ...options, headers });
  if (!response.ok) {
    if (client && response.status === 401) leave();
    throw new Error(({
      400: "Check the case fields or PDF filename.",
      401: client ? "Code invalid or expired." : "Session expired. Sign in again.",
      404: "Case or document unavailable.",
      409: "That case number already exists.",
      413: "File exceeds 5 MiB.",
      415: "Choose a PDF with a valid header and end marker."
    })[response.status] || "Could not complete the request. Check server storage.");
  }
  return response;
}
async function run(action, trigger) {
  if (trigger) trigger.disabled = true;
  el("message").textContent = "";
  try { await action(); }
  catch (err) {
    el("message").textContent = err.message;
    el("message").scrollIntoView({ block: "nearest" });
  } finally { if (trigger) trigger.disabled = false; }
}

async function view(file, page = 1) {
  clearViewer();
  const current = generation;
  const blob = await (await request("/files/" + file.id)).blob();
  if (current !== generation) return;
  preview = URL.createObjectURL(blob);
  const frame = document.createElement("iframe");
  frame.title = file.name;
  frame.src = preview + "#page=" + page;
  const link = document.createElement("a");
  link.href = preview;
  link.download = file.name;
  link.textContent = "Download " + file.name;
  el("viewer").append(frame, link);
  link.scrollIntoView({ block: "nearest" });
}
function renderFiles(files) {
  const list = el("files");
  list.replaceChildren();
  if (!files.length) list.textContent = client ? "No PDFs shared yet." : "No PDFs added yet.";
  for (const file of files) {
    const row = document.createElement("div");
    row.className = "row";
    const open = document.createElement("button");
    open.textContent = file.name;
    open.onclick = () => run(() => view(file), open);
    row.append(open);
    if (!client) {
      const share = document.createElement("button");
      share.className = "outline";
      share.textContent = file.shared ? "Stop sharing" : "Share with client";
      share.onclick = () => run(async () => {
        await request("/files/" + file.id + (file.shared ? "/hide" : "/share"), { method: "POST" });
        clearViewer();
        await load(false);
      }, share);
      row.append(share);
    }
    list.append(row);
  }
}
async function load(fill = true) {
  const row = await (await request()).json();
  el("title").textContent = row.title;
  if (client) {
    expiryTimer = setTimeout(leave, Math.max(0, row.remainingMs));
    el("entryForm").hidden = true;
    el("entryForm").reset();
    el("summary").hidden = false;
    el("info").textContent = row.reference + " · " + row.court + " · " + row.status;
    el("date").textContent = "Hearing · " + (row.hearing || "Not scheduled");
  } else if (fill) {
    for (const field of ["title", "reference", "court", "hearing", "status"]) {
      details.elements.namedItem(field).value = row[field];
    }
    el("hint").textContent = "PDF only · 5 MiB maximum · Private until shared";
    el("brief").href = "brief.html?id=" + encodeURIComponent(id);
    el("brief").hidden = false;
    el("sources").href = base + "/sources";
    el("upload").hidden = el("accessTools").hidden = el("sources").hidden = false;
    details.hidden = false;
  }
  renderFiles(row.files);
  if (!client) await openNotebook(row.files, fill);
}

if (client) {
  el("entryForm").onsubmit = event => {
    event.preventDefault();
    token = new FormData(event.target).get("token").trim();
    run(() => load(), event.submitter);
  };
  el("exit").onclick = leave;
} else {
  if (id) {
    details.hidden = true;
    // notebook.js starts loading once all record controls exist.
  }
  details.onsubmit = event => {
    event.preventDefault();
    run(async () => {
      const row = await (await request("", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(details))) })).json();
      if (!id) location.replace("record.html?id=" + row.id);
      else {
        el("title").textContent = row.title;
        el("message").textContent = "Changes saved.";
      }
    }, event.submitter);
  };
  el("upload").onsubmit = event => {
    event.preventDefault();
    run(async () => {
      const file = new FormData(event.target).get("pdf");
      if (file.size > 5242880) throw new Error("File exceeds 5 MiB.");
      await request("/files", { method: "POST", headers: {
        "Content-Type": "application/pdf", "X-File-Name": encodeURIComponent(file.name)
      }, body: file });
      event.target.reset();
      await load(false);
    }, event.submitter);
  };
  for (const action of ["invite", "revoke"]) {
    el(action).onclick = () => run(async () => {
      const result = await (await request("/" + action, { method: "POST" })).json();
      el("code").textContent = result.code || "Access revoked.";
    }, el(action));
  }
}
window.addEventListener("pagehide", () => { if (client) leave(); else clearViewer(); });
window.addEventListener("pageshow", event => { if (event.persisted) location.reload(); });
