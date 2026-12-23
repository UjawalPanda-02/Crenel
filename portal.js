"use strict";

const get = id => document.getElementById(id);
const key = "vakil-setu:demo:tasks";
const form = get("signin") || get("logout");

function clearTasks() {
  try { sessionStorage.removeItem(key); } catch { /* Storage unavailable. */ }
}

if (document.documentElement.hasAttribute("data-local")) {
  get("preview").hidden = true;
  form.hidden = false;
  form.addEventListener("submit", clearTasks);
  if (get("notice")) {
    const status = new URLSearchParams(location.search).get("status");
    get("notice").textContent = ({
      invalid: "Code rejected. Check the latest code in the terminal.",
      expired: "Sign in to access the workspace.",
      limited: "Too many attempts. Please wait one minute."
    })[status] || "";
  }
  window.addEventListener("pageshow", event => {
    if (event.persisted) location.reload();
  });
} else if (get("logout")) {
  get("preview").addEventListener("click", clearTasks);
}

if (get("filter")) {
  if (!document.documentElement.hasAttribute("data-local")) {
    const matter = document.querySelector(".matter");
    get("filter").oninput = event => {
      const term = event.target.value.trim().toLowerCase();
      matter.hidden = !matter.textContent.toLowerCase().includes(term);
      get("empty").hidden = !matter.hidden;
    };
  }
  const tasks = [...document.querySelectorAll("input[type=checkbox]")];
  function refresh() {
    const remaining = tasks.filter(task => !task.checked).length;
    get("remaining").textContent = String(remaining).padStart(2, "0");
  }
  function unavailable() {
    get("storage").textContent = "Storage unavailable. Changes last only on this page.";
  }
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) || "[]");
    tasks.forEach((task, i) => { task.checked = saved[i] === true; });
  } catch { unavailable(); }
  tasks.forEach(task => task.onchange = () => {
    refresh();
    try { sessionStorage.setItem(key, JSON.stringify(tasks.map(item => item.checked))); }
    catch { unavailable(); }
  });
  refresh();
}
