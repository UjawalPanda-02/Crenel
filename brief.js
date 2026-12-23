"use strict";

const el = id => document.getElementById(id);
const caseId = new URLSearchParams(location.search).get("id");
const prefix = "/api/cases/" + encodeURIComponent(caseId);
const prompts = [
  "Which facts are disputed?\n\nWhich originals or witness notes still need checking?\n\nWhat is the next action?",
  "Which order or action is at issue?\n\nWhere are the relevant annexures?\n\nWhat relief will counsel discuss?",
  "Which findings from earlier courts matter?\n\nWhich questions need argument?\n\nWhich paper-book pages support each point?"
];
const notes = [...prompts];
const selected = [];
const coverage = [];
let ids = [], draft, readerURL, busy = false;
const history = [];
let notebook, prepared = [], savingNotes = false;
async function saveEntry(event) {
  if (!notebook || savingNotes) return;
  savingNotes = true;
  el("saveNotes").disabled = true;
  const values = notebook.record?.payload || { events: [], tasks: [] };
  try {
    const update = { ...values, version: notebook.latest };
    if (event) {
      if (values.events.some(e => e.file === event.id && e.page === event.page && e.date === event.date && e.fact === event.text)) {
        el("notesStatus").textContent = "This passage is already in the notebook.";
        return;
      }
      update.events = [...values.events, { date:event.date, fact:event.text, file:event.id, page:event.page, kind:"Document", status:"Pending" }];
    } else update.workingNotes = el("notes").value;
    notebook = await api("/notebook", update);
    el("notesStatus").textContent = event ? "Added as pending. Review in Case file." : "Working notes saved.";
  } catch (error) {
    el("notesStatus").textContent = "Could not save. Check for a newer notebook version before reloading. " + error.message;
  } finally {
    savingNotes = false;
    el("saveNotes").disabled = false;
    el("notesStatus").scrollIntoView({ block:"nearest" });
  }
}
el("saveNotes").onclick = () => saveEntry(null);
const review = createReview({ el, node, api, openPage });


function node(tag, text) {
  const item = document.createElement(tag);
  item.textContent = text;
  return item;
}
function status(text) { el("status").textContent = text; }
async function api(path, body, pdf = false) {
  const response = await fetch(prefix + path, body ? {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body)
  } : {});
  if (!response.ok) throw new Error(({
    401: "Session expired. Sign in again.", 404: "Source unavailable.",
    409: "Analysis expired. Prepare the brief again.", 422: "Cannot read this PDF. Check for encryption or corruption.",
    429: "Another PDF is processing. Retry shortly.", 503: "Install Python and requirements.txt on the server.",
    504: "Processing timed out. Try a shorter PDF."
  })[response.status] || "Could not process this request.");
  return pdf ? response.blob() : response.json();
}
function lock(value) {
  busy = value;
  for (const { input } of selected) input.disabled = busy;
  el("scan").disabled = busy;
  el("saveReview").disabled = busy || !draft;
  const count = selected.filter(s => s.input.checked).length;
  el("build").disabled = busy || count < 1 || count > 8;
  el("download").disabled = el("ask").disabled = busy || !draft;
}
function reset() {
  ids = [];
  draft = null;
  review.hide();
  history.length = coverage.length = 0;
  el("mode").textContent = "Each excerpt opens the corresponding PDF. Verify each date against the original.";
  for (const name of ["summary", "dates", "answers"]) el(name).replaceChildren();
  for (const entry of selected) entry.feedback.textContent = "";
  status("Select one to eight PDFs, then prepare the brief.");
  lock(false);
}
async function openPage(row) {
  const dialog = el("reader");
  el("caption").textContent = row.name + " · PDF page " + row.page;
  el("excerpt").textContent = row.text;
  dialog.showModal();
  const frame = dialog.querySelector("iframe");
  const signal = Symbol();
  frame.pending = signal;
  try {
    const blob = await api("/files/" + row.id, null, true);
    if (!dialog.open || frame.pending !== signal) return;
    readerURL = URL.createObjectURL(blob);
    frame.src = readerURL + "#page=" + row.page;
  } catch (err) {
    if (frame.pending === signal) el("excerpt").textContent = err.message;
  }
}
el("close").onclick = () => el("reader").close();
el("reader").onclose = () => {
  const frame = el("reader").querySelector("iframe");
  frame.pending = null;
  frame.removeAttribute("src");
  if (readerURL) URL.revokeObjectURL(readerURL);
  readerURL = null;
};

function label(row) {
  return [row.date, row.name, "PDF p. " + row.page, row.method].filter(Boolean).join(" · ");
}
function show(container, rows, empty) {
  if (!rows.length) container.append(node("p", empty));
  for (const row of rows) {
    const button = node("button", row.text);
    button.className = "quote";
    button.prepend(node("small", label(row)));
    button.onclick = () => openPage(row);
    container.append(button);
    if (container === el("dates") && notebook) {
      const pin = node("button", "Add to chronology");
      pin.className = "outline";
      pin.onclick = () => saveEntry(row);
      container.append(pin);
    }
  }
}
function method(data) {
  return data.mode === "model" ? "AI-selected source excerpts" : "Local keyword selection";
}

function describe(data) {
  const flags = data.pages.filter(p => !p.readable || p.truncated || !["text", "ocr"].includes(p.method))
    .map(p => p.number + " (" + p.method + (p.truncated ? ", truncated" : "") + ")");
  const read = data.pages.filter(p => p.readable).length;
  return read + "/" + data.total + " readable · " + data.pages.filter(p => p.method === "ocr").length +
    " OCR" + (data.total > data.pages.length ? " · First 40 only" : "") +
    (flags.length ? " · Check pages " + flags.join(", ") : "");
}
el("build").onclick = async () => {
  reset();
  lock(true);
  try {
    for (const { input, file, feedback } of selected.filter(s => s.input.checked)) {
      status("Reading " + file.name + "…");
      try {
        const result = await api("/files/" + file.id + (el("scan").checked ? "/scan" : "/extract"), {});
        feedback.textContent = describe(result);
        if (result.pages.some(p => p.readable)) ids.push(file.id);
      } catch (err) { feedback.textContent = err.message; }
      coverage.push(file.name + " · " + feedback.textContent);
    }
    if (!ids.length) return status("No readable text. Check the file messages above.");
    status("Selecting source passages…");
    draft = await api("/brief", { ids });
    if (draft.review) review.render(draft.review, ids);
    el("mode").textContent = method(draft) + ". Verify each passage against the original PDF.";
    show(el("summary"), draft.quotes, "No key passages identified.");
    show(el("dates"), draft.timeline, "No supported dates found.");
    status(ids.length + " of " + coverage.length + " files contributed text. " + draft.timeline.length +
      " of " + draft.totalEvents + " date mentions shown. Check coverage above.");
  } catch (err) { status(err.message); }
  finally { lock(false); }
};
el("query").onsubmit = async event => {
  event.preventDefault();
  const question = el("question").value.trim();
  if (!question || busy || !draft) return;
  lock(true);
  const answer = node("section", "");
  answer.append(node("h3", question));
  el("answers").prepend(answer);
  el("answers").scrollTop = 0;
  try {
    const data = await api("/brief", { ids, question });
    history.push({ question, ...data });
    answer.append(node("p", method(data)));
    show(answer, data.quotes, "No supporting passage found. Try the document’s wording.");
    el("question").value = "";
  } catch (err) { answer.append(node("p", err.message)); }
  finally { lock(false); }
};
el("scan").onchange = reset;
el("court").onchange = () => { el("notes").value = notes[el("court").selectedIndex]; };
el("notes").oninput = () => { notes[el("court").selectedIndex] = el("notes").value; };

el("download").onclick = () => {
  const format = row => label(row) + "\n" + row.text;
  const lines = ["DRAFT · Verify against original PDFs", el("title").textContent, el("meta").textContent,
    "Notebook · Approved events and preparation", ...prepared, "Coverage", ...coverage, ...review.exportLines(), el("status").textContent, "Summary · " + method(draft), ...draft.quotes.map(format),
    "Date mentions to verify", ...draft.timeline.map(format),
    ...history.flatMap(h => [h.question, method(h), ...(h.quotes.length ? h.quotes.map(format) : ["No match"])]),
    el("court").value + " · Notes", el("notes").value];
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([lines.join("\n\n")], { type: "text/plain;charset=utf-8" }));
  link.download = "hearing-draft.txt";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
};

async function init() {
  if (!caseId) return status("Open a saved case first.");
  el("back").href = "record.html?id=" + encodeURIComponent(caseId);
  const matter = await api("");
  el("title").textContent = matter.title;
  el("meta").textContent = [matter.reference, matter.court, matter.hearing || "No hearing date"].join(" · ");
  el("court").selectedIndex = /supreme/i.test(matter.court) ? 2 : /high court/i.test(matter.court) ? 1 : 0;
  el("court").onchange();
  try {
    notebook = await api("/notebook");
    const data = notebook.record?.payload;
    if (data?.workingNotes) {
      el("notes").value = data.workingNotes;
      notes[el("court").selectedIndex] = data.workingNotes;
    }
    el("saveNotes").disabled = false;
    for (const event of data?.events || []) {
      if (event.status !== "Approved") continue;
      const file = matter.files.find(item => item.id === event.file);
      const line = [event.date, event.kind, event.fact, file && file.name + " p. " + event.page].filter(Boolean).join(" · ");
      prepared.push(line);
      const item = node(file ? "button" : "p", line);
      if (file) {
        item.className = "quote";
        item.onclick = () => openPage({ ...file, page:event.page, text:event.fact });
      }
      el("approved").append(item);
    }
    if (!prepared.length) el("approved").textContent = "No approved events in the notebook yet.";
    for (const field of ["purpose","order","arguments","risks","authorities","directions"]) {
      if (data?.[field]) prepared.push(field.toUpperCase() + " · " + data[field]);
    }
    for (const task of data?.tasks || []) if (!task.done) prepared.push("Open task · " + task.due + " " + task.task);
  } catch { el("notesStatus").textContent = "Notebook unavailable. Check storage before exporting."; }
  await review.restore();
  for (const file of matter.files) {
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = selected.length < 8;
    input.onchange = reset;
    const item = node("label", file.name);
    item.prepend(input);
    const feedback = node("p", "");
    el("bundle").append(item, feedback);
    selected.push({ file, input, feedback });
  }
  reset();
  if (!selected.length) status("Attach a PDF from the case file first.");
}
window.addEventListener("pageshow", event => { if (event.persisted) location.reload(); });
init().catch(err => status(err.message));
