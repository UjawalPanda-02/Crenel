"use strict";

const months = [
  "january జనవరి", "february ఫిబ్రవరి", "march మార్చి", "april ఏప్రిల్",
  "may మే", "june జూన్", "july జూలై", "august ఆగస్టు", "september సెప్టెంబర్",
  "october అక్టోబర్", "november నవంబర్", "december డిసెంబర్"
].map(pair => [...pair.split(" "), pair.slice(0, 3)]);

function dates(text) {
  const normalized = text.replace(/[౦-౯]/gu, digit => String(digit.charCodeAt(0) - 0xC66));
  const found = new Set();
  const pattern = /(?<!\d)(?:(\d{4})-(\d{1,2})-(\d{1,2})|(\d{1,2})[ ./\-]+([\p{L}\p{M}]+|\d{1,2})[ ,./\-]+(\d{4}))(?!\d)/gu;
  for (const [, y, m, d, day, month, year] of normalized.matchAll(pattern)) {
    const number = m || Number(month) || months.findIndex(row => row.includes(month.toLowerCase())) + 1;
    const iso = [y || year, String(number).padStart(2, "0"), (d || day).padStart(2, "0")].join("-");
    if (Number.isFinite(Date.parse(iso)) && new Date(iso).toISOString().startsWith(iso)) found.add(iso);
  }
  return [...found];
}

function passages(documents) {
  const result = [];
  for (const doc of documents) {
    for (const page of doc.pages) {
      const lines = page.text.normalize().split(/(?<=[.!?।])\s+|\r?\n\s*\r?\n/u);
      for (const line of lines) {
        for (const text of line.replace(/\s+/g, " ").trim().match(/.{1,550}/gu) || []) {
          if (text.length < 3) continue;
          result.push({ text, id: doc.id, name: doc.name, page: page.number,
            method: page.method, dates: dates(text) });
        }
      }
    }
  }
  return result;
}

const ignore = new Set("a an the when what where who why which is was how much were are of by to in at on for did does do and has have it this that from case document ఎప్పుడు ఎంత ఎవరు".split(" "));
function tokens(text) {
  return new Set((text.normalize().toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || [])
    .filter(word => !ignore.has(word)));
}

function shortlist(rows, question = "") {
  const terms = tokens(question);
  const scores = rows.map(row => {
    const words = tokens(row.text);
    const matches = [...terms].filter(term => words.has(term)).length;
    const weight = Number(row.dates.length > 0) + Number(/₹|paid|order|agreement|ఆదేశం|చెల్లింపు/iu.test(row.text));
    return { row, score: question ? matches * 10 + (matches ? weight : 0) : weight + 1 };
  }).filter(item => item.score).sort((a,b) => b.score - a.score);
  const unique = new Set();
  const seen = new Set();
  const first = [], rest = [];
  for (const { row } of scores) {
    if (unique.has(row.text)) continue;
    unique.add(row.text);
    (question || seen.has(row.id) ? rest : first).push(row);
    seen.add(row.id);
  }
  return first.concat(rest).slice(0, 16);
}

function timeline(rows) {
  return rows.flatMap(row => row.dates.map(date => ({ ...row, date })))
    .sort((a, b) => a.date.localeCompare(b.date));
}

if (typeof module !== "undefined") module.exports = { dates, passages, shortlist, timeline };
