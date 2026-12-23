"use strict";

// Shared with files.js on the authenticated record page.
const book = el("notebook");
let latest = 0, savedVersion = 0, sources = [], dirty = false, saving = false;
const fields = ["client", "contact", "opponent", "background", "purpose", "order", "arguments", "risks", "authorities", "directions"];

function markDirty() {
  dirty = true;
  el("result").textContent = "Unsaved changes";
}
function control(parent, title, name, value, type, choices) {
  const label = document.createElement("label");
  label.textContent = title;
  const input = document.createElement(choices ? "select" : "input");
  input.dataset.key = name;
  if (choices) {
    for (const [key, text] of choices) input.add(new Option(text, key));
  } else input.type = type;
  if (type === "checkbox") input.checked = !!value;
  else input.value = value ?? "";
  label.append(input);
  parent.append(label);
  return input;
}
function sourceOptions() { return [["","No attachment"], ...sources.map(f => [f.id, f.name])]; }
function addLine(kind, data = {}) {
  const line = document.createElement("div");
  line.className = "line";
  if (kind === "events") {
    control(line, "Date", "date", data.date, "date").required = true;
    control(line, "Description", "fact", data.fact, "text").required = true;
    const list = values => values.map(v => [v,v]);
    const category = control(line, "Type", "kind", data.kind || "Allegation", "", list(["Allegation","Document","Hearing","Other"]));
    control(line, "Review", "status", data.status || "Pending", "", list(["Pending","Approved","Rejected"]));
    const file = control(line, "Source PDF", "file", data.file, "", sourceOptions());
    const page = control(line, "PDF page", "page", data.page, "number");
    page.min = 1;
    page.max = 99999;
    const open = document.createElement("button");
    open.type = "button";
    open.className = "outline";
    open.textContent = "Open source";
    open.onclick = () => run(() => view(sources.find(f => f.id === file.value), Number(page.value) || 1), open);
    line.append(open);
    function sync() {
      file.required = category.value === "Document";
      page.required = !!file.value;
      page.disabled = open.disabled = !file.value;
    }
    file.onchange = category.onchange = sync;
    sync();
  } else {
    control(line, "Action", "task", data.task, "text").required = true;
    control(line, "Due date", "due", data.due, "date");
    control(line, "Done", "done", data.done, "checkbox");
  }
  const remove = document.createElement("button");
  remove.textContent = "Remove";
  remove.type = "button";
  remove.className = "outline";
  remove.onclick = () => { line.remove(); markDirty(); };
  line.append(remove);
  el(kind).append(line);
}
function collect(kind) {
  return [...el(kind).children].map(line => Object.fromEntries([...line.querySelectorAll("[data-key]")].map(field =>
    [field.dataset.key, field.type === "checkbox" ? field.checked : field.type === "number" ? Number(field.value) : field.value])));
}
function display({ latest: head, revisions, record }) {
  latest = head;
  savedVersion = record?.version || 0;
  const values = record?.payload || {};
  for (const field of fields) book.elements.namedItem(field).value = values[field] || "";
  for (const name of ["events","tasks"]) {
    el(name).replaceChildren();
    for (const item of values[name] || []) addLine(name, item);
  }
  el("versions").replaceChildren();
  for (const v of revisions) el("versions").add(new Option("Version " + v.version + " · " + new Date(v.saved).toLocaleString(), v.version));
  el("versions").value = String(savedVersion);
  el("versions").hidden = !latest;
  el("bookStatus").textContent = savedVersion === latest ? "Only approved chronology entries appear in the hearing export." : "Viewing an earlier version. Select the latest version to edit.";
  el("entries").disabled = el("saveBook").disabled = savedVersion !== latest;
  el("result").textContent = savedVersion ? "Viewing version " + savedVersion : "No saved versions";
  dirty = false;
}

async function notebookRequest(path, data) {
  const response = await fetch(base + "/notebook" + path, data ? {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data)
  } : {});
  if (!response.ok) throw new Error(({
    401: "Session expired. Sign in in another tab before saving again.",
    409: "A newer version exists. Preserve your edits and reload before retrying.",
    400: "Check event dates, sources and task fields.",
    413: "Notebook exceeds 512 KiB."
  })[response.status] || "Notebook unavailable. Check the database connection and migrations.");
  return response.json();
}
async function openNotebook(files, initial) {
  sources = files;
  if (!initial) {
    for (const select of book.querySelectorAll('[data-key="file"]')) {
      const previous = select.value;
      select.replaceChildren(...sourceOptions().map(([key, name]) => new Option(name, key)));
      select.value = previous;
    }
    return;
  }
  display(await notebookRequest(""));
  el("book").hidden = el("recordNav").hidden = false;
}
el("versions").onchange = async event => {
  if (dirty && !confirm("Discard unsaved edits to open another version?")) {
    event.target.value = String(savedVersion);
    return;
  }
  event.target.disabled = true;
  el("entries").disabled = el("saveBook").disabled = true;
  try { display(await notebookRequest("/" + event.target.value)); }
  catch (err) {
    event.target.value = String(savedVersion);
    el("result").textContent = err.message;
    el("entries").disabled = el("saveBook").disabled = savedVersion !== latest;
  } finally { event.target.disabled = false; }
};
book.oninput = markDirty;
el("addTask").onclick = () => { addLine("tasks"); markDirty(); };
el("addEvent").onclick = () => { addLine("events"); markDirty(); };
book.onsubmit = async event => {
  event.preventDefault();
  if (saving || latest !== savedVersion) return;
  const payload = Object.fromEntries(new FormData(book));
  Object.assign(payload, { version: latest, tasks: collect("tasks"), events: collect("events") });
  saving = el("versions").disabled = el("entries").disabled = el("saveBook").disabled = true;
  try {
    display(await notebookRequest("", payload));
    el("result").textContent = "Saved · version " + savedVersion;
  } catch (err) { el("result").textContent = err.message; }
  finally { saving = el("versions").disabled = el("entries").disabled = el("saveBook").disabled = false; }
};
el("exportBook").onclick = () => {
  const approved = collect("events").filter(e => e.status === "Approved").sort((a,b) => a.date.localeCompare(b.date));
  const lines = ["Hearing notes · Review before use", el("title").textContent,
    details.elements.namedItem("hearing").value, "Approved chronology",
    ...approved.map(e => [e.date,e.kind,e.fact,e.file && sources.find(f => f.id === e.file)?.name + " p. " + e.page].filter(Boolean).join(" · "))];
  for (const name of fields.slice(3)) {
    const field = book.elements.namedItem(name);
    if (field.value) lines.push(field.labels[0].firstChild.textContent, field.value);
  }
  lines.push("Open tasks", ...collect("tasks").filter(t => !t.done).map(t => t.due + " " + t.task));
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([lines.join("\n\n")], { type: "text/plain;charset=utf-8" }));
  link.download = "hearing-notes.txt";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
};
window.addEventListener("beforeunload", event => {
  if (dirty || saving) { event.preventDefault(); event.returnValue = true; }
});
for (const area of book.querySelectorAll("textarea")) area.maxLength = 6000;
if (id) run(() => load(true));
