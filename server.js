"use strict";

const http = require("node:http");
const { randomBytes } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const publicFiles = ["index.html", "portal.css", "portal.js"];
const privateFiles = ["case.html", "dashboard.html", "style.css", "matter.js", "app.js"];
const types = { html: "text/html", js: "text/javascript", css: "text/css" };
const lifetime = 1800;

function createPortal(showCode, now = Date.now) {
  const files = new Map([...publicFiles, ...privateFiles].map(name => {
    const text = readFileSync(join(__dirname, name), "utf8");
    return ["/" + name, text.replace('<html lang="en">', '<html lang="en" data-local>')];
  }));
  let code, session, expires = 0, failures = 0, retryAt = 0;
  function rotate() {
    code = randomBytes(12).toString("hex");
    showCode(code);
  }
  rotate();

  return http.createServer(async (req, res) => {
    const host = "127.0.0.1:" + req.socket.localPort;
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Security-Policy", "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    function finish(status, headers = {}, body = "") {
      res.writeHead(status, headers);
      res.end(body);
    }
    function redirect(location) { finish(303, { Location: location }); }
    function cookie(value, seconds) {
      res.setHeader("Set-Cookie", "vs=" + value + "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" + seconds);
    }
    if (req.headers.host !== host) return finish(403);
    const path = req.url.split("?")[0];
    const valid = () => session && expires > now() &&
      (req.headers.cookie || "").split(/; */).includes("vs=" + session);

    if (req.method === "POST") {
      if (req.headers.origin !== "http://" + host) return finish(403);
      if (path === "/logout") {
        if (valid()) session = undefined;
        cookie("", 0);
        return redirect("/");
      }
      if (path !== "/login") return finish(404);
      if (req.headers["content-type"]?.split(";")[0] !== "application/x-www-form-urlencoded") return finish(415);
      let body = "";
      try {
        for await (const chunk of req) {
          if (body.length + chunk.length > 512) return finish(413);
          body += chunk;
        }
      } catch { return finish(400); }
      if (now() < retryAt) return redirect("/?status=limited#access");
      if (new URLSearchParams(body).get("code")?.trim() !== code) {
        if (++failures >= 5) {
          failures = 0;
          retryAt = now() + 60000;
          return redirect("/?status=limited#access");
        }
        return redirect("/?status=invalid#access");
      }
      failures = 0;
      rotate();
      session = randomBytes(32).toString("hex");
      expires = now() + lifetime * 1000;
      cookie(session, lifetime);
      return redirect("/dashboard.html");
    }

    if (req.method !== "GET") return finish(405);
    const file = path === "/" ? "/index.html" : path;
    if (!files.has(file)) return finish(404);
    if (privateFiles.includes(file.slice(1)) && !valid()) return redirect("/?status=expired#access");
    finish(200, { "Content-Type": types[file.split(".").pop()] + "; charset=utf-8" }, files.get(file));
  });
}

module.exports = { createPortal };
if (require.main === module) {
  createPortal(code => console.log("Next one-time code:", code))
    .listen(8418, "127.0.0.1", () => console.log("Open http://127.0.0.1:8418"));
}
