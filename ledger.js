"use strict";

function invalid() {
  throw Object.assign(new Error("Invalid case notebook"), { status: 400 });
}

function clean(value, limit, required = false) {
  if (typeof value !== "string" || value.length > limit || value.includes("\0")) invalid();
  if (required && !value.trim()) invalid();
  return value.trim();
}

function date(value, required = false) {
  if (value === "" && !required) return "";
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      !Number.isFinite(Date.parse(value)) || !new Date(value).toISOString().startsWith(value)) invalid();
  return value;
}

function validateNotebook(body, files) {
  if (!body || !Number.isSafeInteger(body.version) || body.version < 0 ||
      !Array.isArray(body.events) || body.events.length > 200 ||
      !Array.isArray(body.tasks) || body.tasks.length > 200) invalid();
  const note = {};
  for (const field of ["client","contact","opponent","background","purpose","order","arguments","risks","authorities","directions","workingNotes"]) {
    note[field] = clean(body[field] ?? "", 6000);
  }
  note.tasks = body.tasks.map(item => {
    if (!item || typeof item.done !== "boolean") invalid();
    return { task: clean(item.task, 500, true), due: date(item.due), done: item.done };
  });
  note.events = body.events.map(event => {
    if (!event || !["Allegation","Document","Hearing","Other"].includes(event.kind) ||
        !["Pending","Approved","Rejected"].includes(event.status)) invalid();
    const source = files.find(f => f.id === event.file);
    if ((event.file || event.kind === "Document") && !source) invalid();
    if (source && (!Number.isInteger(event.page) || event.page < 1 || event.page > 99999)) invalid();
    return { date: date(event.date, true), fact: clean(event.fact, 1200, true), kind: event.kind,
      status: event.status, file: source?.id || "", page: source ? event.page : null };
  }).sort((a,b) => a.date.localeCompare(b.date));
  return note;
}

module.exports = { validateNotebook };
