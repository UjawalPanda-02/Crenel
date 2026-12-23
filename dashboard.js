"use strict";

if (document.documentElement.hasAttribute("data-local")) {
  const list = document.getElementById("records");
  const filter = document.getElementById("filter");
  const notice = document.getElementById("recordsNotice");
  document.getElementById("new").hidden = false;
  document.getElementById("tour").hidden = false;
  const start = document.getElementById("tryDemo");
  start.onclick = async () => {
    start.disabled = true;
    try {
      const response = await fetch("/api/cases/demo", { method: "POST" });
      if (!response.ok) throw new Error();
      const demo = await response.json();
      location.assign("brief.html?guided=1&id=" + demo.id);
    } catch {
      start.disabled = false;
      notice.textContent = "Could not create the demo. Check storage and sign in again.";
    }
  };
  notice.textContent = "Loading cases…";
  function search() {
    const term = filter.value.trim().toLowerCase();
    const cards = [...document.querySelectorAll(".matter")];
    for (const card of cards) card.hidden = !card.textContent.toLowerCase().includes(term);
    document.getElementById("empty").hidden = cards.some(card => !card.hidden);
  }
  filter.oninput = search;
  fetch("/api/cases").then(async response => {
    if (!response.ok) throw new Error();
    const cases = await response.json();
    const active = cases.filter(row => row.status === "Active");
    document.getElementById("active").textContent = String(active.length + 1).padStart(2, "0");
    document.getElementById("hearings").textContent = String(active.filter(row => row.hearing).length + 1).padStart(2, "0");
    for (const row of cases) {
      const link = document.createElement("a");
      link.href = "record.html?id=" + row.id;
      link.className = "matter";
      for (const [tag, text] of [["small", row.reference + " · " + row.status], ["h2", row.title],
        ["p", row.court + (row.hearing ? " · " + row.hearing : "")], ["b", "Open case →"]]) {
        const child = document.createElement(tag);
        child.textContent = text;
        link.append(child);
      }
      list.append(link);
    }
    notice.textContent = "Includes one built-in example. Use fictional records only.";
    search();
  }).catch(() => { notice.textContent = "Cases unavailable. Check storage or sign in again."; });
}
