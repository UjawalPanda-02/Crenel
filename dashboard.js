"use strict";

function overview(rows, today, term = "") {
  const active = rows.filter(row => row.status === "Active");
  const hearings = active.filter(row => row.hearing && row.hearing >= today)
    .sort((a, b) => a.hearing.localeCompare(b.hearing));
  const matches = rows.filter(row => [row.title, row.reference, row.court, row.status]
    .some(text => text.toLowerCase().includes(term.trim().toLowerCase())));
  return { active: active.length, closed: rows.length - active.length, hearings, matches };
}
function indiaDate(now) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(now);
}
if (typeof module !== "undefined") module.exports = { overview, indiaDate };
else {
  const get = id => document.getElementById(id);
  function link(row, hearing) {
    const card = document.createElement("a");
    card.className = "matter";
    card.href = "record.html?id=" + encodeURIComponent(row.id);
    const heading = document.createElement("small");
    heading.textContent = hearing ? new Date(row.hearing + "T00:00:00Z").toLocaleDateString("en-IN",
      { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "long", year: "numeric" })
      : row.reference + " · " + row.status;
    const title = document.createElement("h2");
    title.textContent = row.title;
    card.append(heading, title, document.createTextNode(row.court + " →"));
    return card;
  }
  fetch("/api/cases").then(async response => {
    if (response.status === 401) return location.replace("/?status=expired");
    if (!response.ok) throw new Error();
    const rows = await response.json();
    function render() {
      const view = overview(rows, indiaDate(new Date()), get("filter").value);
      get("active").textContent = view.active;
      get("closed").textContent = view.closed;
      get("hearings").textContent = view.hearings.length;
      get("records").replaceChildren(...view.matches.map(row => link(row, false)));
      get("calendar").replaceChildren(...view.hearings.map(row => link(row, true)));
      if (!view.hearings.length) get("calendar").textContent = "No upcoming hearings scheduled.";
      get("notice").textContent = !rows.length ? "Choose New case to start your case register."
        : !view.matches.length ? "No matching cases." : "";
    }
    get("filter").oninput = render;
    render();
  }).catch(() => { get("notice").textContent = "Could not load cases. Check the server and reload."; });
  window.addEventListener("pageshow", e => { if (e.persisted) location.reload(); });
}
