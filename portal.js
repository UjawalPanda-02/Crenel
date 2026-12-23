"use strict";
if (document.documentElement.hasAttribute("data-local")) {
  document.getElementById("offline").hidden = true;
  document.getElementById("signin").hidden = false;
  const status = new URLSearchParams(location.search).get("status");
  document.getElementById("notice").textContent = ({
    invalid: "Code rejected. Use the latest code in the terminal.",
    expired: "Session expired. Please sign in again.",
    limited: "Too many attempts. Wait one minute."
  })[status] || "";
}
