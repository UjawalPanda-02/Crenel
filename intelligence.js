"use strict";

// Review cues only. A shared term does not establish the same transaction.
const topics = [
  ["Advance", /\badvance\b|ముందస్తు/iu],
  ["Rent", /\brent\b|అద్దె/iu],
  ["Loan", /\bloan\b|రుణం/iu],
  ["Deposit", /\bdeposit\b|డిపాజిట్/iu]
];
const kinds = [
  ["Agreement", /\bagreement\b|ఒప్పందం/iu],
  ["Receipt", /\breceipt\b|రసీదు/iu],
  ["Statement", /\bstatement\b|వాంగ్మూలం/iu],
  ["Order", /\border\b|ఉత్తర్వు/iu],
  ["Notice", /\bnotice\b|నోటీసు/iu]
];
function rupees(text) {
  const normalized = text.replace(/[౦-౯]/gu, d => String(d.charCodeAt(0) - 0xc66));
  const result = [];
  for (const match of normalized.matchAll(/(?:₹|\bINR\b|\bRs\.?)\s*(\d[\d,]*(?:\.\d{1,2})?)(?![\d,]|\.\d)/giu)) {
    const amount = match[1].replace(/,+$/, "");
    if (!/^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})*,\d{3})(?:\.\d{1,2})?$/.test(amount)) continue;
    const suffix = normalized.slice(match.index + match[0].length);
    if (/^\s*(?:lakhs?|lacs?|crores?|million|thousand|లక్ష|కోట్ల)/iu.test(suffix)) continue;
    const value = Math.round(Number(amount.replaceAll(",", "")) * 100);
    if (Number.isSafeInteger(value)) result.push(value);
  }
  return [...new Set(result)];
}

function analyse(rows, documents) {
  const groups = new Map();
  const links = new Map();
  function connect(type, value, row) {
    const key = type + " · " + value;
    if (!links.has(key) && links.size >= 80) return;
    if (!links.has(key)) links.set(key, []);
    const refs = links.get(key);
    if (refs.length < 12 && !refs.some(r => r.id === row.id && r.page === row.page)) refs.push(row);
  }

  for (const row of rows) {
    const matches = topics.filter(([, pattern]) => pattern.test(row.text));
    const amounts = rupees(row.text);
    for (const [topic] of matches) connect("Topic", topic, row);
    for (const date of row.dates) connect("Date", date, row);
    for (const value of amounts) connect("INR", String(value / 100), row);
    for (const role of ["buyer", "seller", "plaintiff", "defendant", "tenant", "landlord"]) {
      if (new RegExp("\\b" + role + "\\b", "i").test(row.text)) connect("Role", role, row);
    }
    if (matches.length !== 1 || amounts.length !== 1) continue;
    const topic = matches[0][0];
    if (!groups.has(topic)) groups.set(topic, []);
    const entries = groups.get(topic);
    if (entries.length < 20 && !entries.some(e => e.row.id === row.id && e.row.page === row.page && e.value === amounts[0])) {
      entries.push({ value: amounts[0], row });
    }
  }
  const conflicts = [];
  for (const [topic, entries] of groups) {
    const values = entries.map(e => e.value);
    const difference = Math.max(...values) - Math.min(...values);
    if (difference && new Set(entries.map(e => e.row.id + ":" + e.row.page)).size > 1) {
      conflicts.push({ topic, difference, entries });
    }
  }
  const identified = new Set();
  for (const doc of documents) {
    const heading = doc.name.replace(/[_-]/g, " ") + " " + (doc.pages[0]?.text || "").slice(0, 90).split(/\r?\n/)[0];
    for (const [kind, pattern] of kinds) if (pattern.test(heading)) identified.add(kind);
  }
  const expected = new Set();
  if (groups.has("Advance") || groups.has("Deposit")) {
    expected.add("Agreement");
    expected.add("Receipt");
  }
  if (rows.some(r => /\b(?:attached|enclosed|annexed)\s+(?:court\s+)?order\b/i.test(r.text))) expected.add("Order");
  return {
    conflicts, links: [...links].map(([label, sources]) => ({ label, sources })),
    missing: [...expected].filter(kind => !identified.has(kind)),
    files: documents.map(({ id, name }) => ({ id, name }))
  };
}
module.exports = { rupees, analyse };
