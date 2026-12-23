"use strict";

const byId = id => document.getElementById(id);
const search = byId("search");
const reader = byId("reader");
let selected = pages[0];
let decision = "Pending review";

function element(tag, text, style) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (style) node.className = style;
  return node;
}

function sourceButton(page, label) {
  const button = element("button", label);
  button.append(element("span", page.title + " · p. " + page.page));
  button.onclick = () => {
    selected = page;
    search.value = "";
    renderFiles();
    renderPage();
    reader.focus();
  };
  return button;
}

function renderFiles() {
  const results = findPages(search.value);
  const list = byId("files");
  list.replaceChildren();
  if (!results.length) list.append(element("p", "No matching pages. Try “advance”."));
  for (const page of results) {
    const button = sourceButton(page, page.title);
    button.lastChild.textContent = (page.lang === "te" ? "Telugu" : "English") + " · Page " + page.page;
    button.setAttribute("aria-pressed", String(selected === page));
    list.append(button);
  }
}

function renderPage() {
  const p = selected;
  byId("page").textContent = "Excerpt · p. " + p.page;
  const passage = element("div", "");
  passage.lang = p.lang || "en";
  passage.append(element("h3", p.heading), element("p", p.intro), element("mark", p.quote));
  reader.replaceChildren(element("small", "Sample document"), element("h2", p.title),
    passage, element("p", p.tail), element("footer", "OS 42/2026   ·   " + p.page));
}

function renderReview(timeline) {
  byId("flags").setAttribute("aria-pressed", String(!timeline));
  byId("events").setAttribute("aria-pressed", String(timeline));
  const panel = byId("review");
  panel.replaceChildren();
  if (timeline) {
    for (const p of pages) {
      const date = new Date(p.date).toLocaleDateString("en-GB",
        { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
      panel.append(element("small", date), sourceButton(p, p.event));
    }
    return;
  }
  panel.append(element("small", decision), element("h3", "Advance differs by ₹50,000"),
    element("p", "Check the amount in each source before relying on it."));
  for (const page of pages) panel.append(sourceButton(page, page.quote.match(/₹[\d,]+/)[0]));
  const action = element("button", decision === "Reviewed" ? "Reopen review" : "Mark as reviewed", "primary");
  action.onclick = () => {
    decision = decision === "Reviewed" ? "Pending review" : "Reviewed";
    renderReview(false);
    panel.lastChild.focus();
  };
  panel.append(action);
}

search.oninput = renderFiles;
byId("flags").onclick = () => renderReview(false);
byId("events").onclick = () => renderReview(true);
byId("export").onclick = () => {
  const url = URL.createObjectURL(new Blob([reviewNotes(decision)], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "OS-42-2026-review.txt";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
};

renderFiles();
renderPage();
renderReview(false);
