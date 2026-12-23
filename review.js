"use strict";

function compareBundles(previous, current) {
  if (!previous) return "First review. Save to compare future bundles.";
  const added = current.filter(f => !previous.files.some(old => old.id === f.id));
  const omitted = previous.files.filter(old => !current.some(f => f.id === old.id));
  return [
    added.length ? "Added to review: " + added.map(f => f.name).join(", ") : "",
    omitted.length ? "Left out of review: " + omitted.map(f => f.name).join(", ") : ""
  ].filter(Boolean).join(" · ") || "Same documents as the last saved review.";
}

function createReview({ el, node, api, openPage }) {
  const money = value => "₹" + (value / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
  const checks = [...el("checks").querySelectorAll("input")];
  let previous, current, included, restoreFailed = false, key = "";
  function sourceButton(row, caption) {
    const button = node("button", row.text);
    button.className = "quote";
    button.prepend(node("small", caption + row.name + " · p. " + row.page));
    button.onclick = () => openPage(row);
    return button;
  }
  function hide() {
    current = null;
    el("intel").hidden = el("reviewTools").hidden = true;
  }
  async function restore() {
    try { previous = await api("/review"); }
    catch { restoreFailed = true; }
  }
  function render(review, ids) {
    current = review;
    included = [...ids];
    el("intel").hidden = el("reviewTools").hidden = false;
    const identity = [...ids].sort().join("/");
    if (key !== identity) {
      key = identity;
      const same = previous && previous.files.map(f => f.id).sort().join("/") === key;
      checks.forEach((check, i) => { check.checked = !!same && previous.checks[i]; });
      el("rating").value = previous?.rating || "";
      el("feedback").value = previous?.feedback || "";
    }
    el("saved").textContent = restoreFailed ? "Saved review unavailable. Check storage before saving." :
      previous ? "Last saved " + new Date(previous.saved).toLocaleString() : "Saves the selected file list, checklist and feedback for this case.";
    el("changes").textContent = restoreFailed ? "No baseline loaded." : compareBundles(previous, review.files);
    const flags = el("flags");
    flags.replaceChildren();
    if (!review.conflicts.length) flags.append(node("p", "No matching amount differences detected. Check the originals."));
    for (const item of review.conflicts) {
      const box = node("section", "");
      box.className = "difference";
      box.append(node("h3", item.topic + " · " + money(item.difference) + " difference"),
        node("p", "Verify whether the highest and lowest amounts refer to the same transaction."));
      const pair = node("div", "");
      pair.className = "comparison";
      for (const entry of item.entries) pair.append(sourceButton(entry.row, money(entry.value) + " · "));
      box.append(pair);
      flags.append(box);
    }
    el("gaps").textContent = review.missing.length
      ? "Check for " + review.missing.join(", ") + ". Not identified in the selected file names or first headings."
      : "No gap flagged by the limited heading checks. Confirm completeness manually.";
    el("connections").replaceChildren();
    for (const link of review.links) {
      const branch = node("details", "");
      branch.append(node("summary", link.label + " (" + link.sources.length + ")"));
      for (const source of link.sources) branch.append(sourceButton(source, ""));
      el("connections").append(branch);
    }
    if (!review.links.length) el("connections").append(node("p", "No supported mentions found."));
  }
  el("saveReview").onclick = async () => {
    if (!current) return;
    const target = current;
    const button = el("saveReview");
    button.disabled = true;
    try {
      previous = await api("/review", {
        ids: included, checks: checks.map(c => c.checked),
        rating: el("rating").value, feedback: el("feedback").value
      });
      restoreFailed = false;
      if (target === current) {
        el("saved").textContent = "Review saved. Reopen this bundle to restore the checklist.";
        el("changes").textContent = "Saved as the comparison baseline.";
      }
    } catch (error) { el("saved").textContent = "Save failed. " + error.message; }
    finally { if (current) button.disabled = false; }
  };
  function exportLines() {
    if (!current) return [];
    return ["Possible differences", ...current.conflicts.flatMap(group => [
      group.topic + " · " + money(group.difference) + " range",
      ...group.entries.map(e => money(e.value) + " · " + e.row.name + " p. " + e.row.page + " · " + e.row.text)
    ]), el("changes").textContent, el("gaps").textContent, "Checklist",
    ...checks.map(c => (c.checked ? "[x] " : "[ ] ") + c.parentElement.textContent.trim())];
  }
  return { restore, hide, render, exportLines };
}

if (typeof module !== "undefined") module.exports = { compareBundles, createReview };
