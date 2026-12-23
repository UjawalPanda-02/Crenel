const test = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { createPortal } = require("./server");

async function setup(t) {
  let code, time = 1;
  const server = createPortal(value => { code = value; }, () => time);
  // Exercise the same routes without sockets in network-restricted environments.
  if (process.env.TEST_HTTP !== "1") {
    const host = "127.0.0.1:8418";
    const origin = "http://" + host;
    const handle = server.listeners("request")[0];
    async function request(method, url, cookie, value, source) {
      const headers = new Headers();
      let result;
      const req = {
        method, url, socket: { localPort: 8418 },
        headers: { host, cookie, origin: source, "content-type": "application/x-www-form-urlencoded" },
        async *[Symbol.asyncIterator]() {
          yield Buffer.from(new URLSearchParams({ code: value }).toString());
        }
      };
      const res = {
        setHeader: (name, val) => headers.set(name, val),
        writeHead(status, fields) {
          for (const [name, val] of Object.entries(fields)) headers.set(name, val);
          result = { status, headers };
        },
        end(body) { result.text = async () => body; }
      };
      await handle(req, res);
      return result;
    }
    return {
      get: (path, cookie) => request("GET", path, cookie),
      post: (path, value, cookie, source = origin) => request("POST", path, cookie, value, source),
      code, advance: ms => { time += ms; }
    };
  }
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => { server.close(); server.closeAllConnections(); });
  const origin = "http://127.0.0.1:" + server.address().port;
  const get = (path, cookie = "") => fetch(origin + path, { redirect: "manual", headers: { cookie } });
  const post = (path, value, cookie = "", source = origin) => fetch(origin + path, {
    redirect: "manual", method: "POST", headers: { origin: source, cookie },
    body: new URLSearchParams({ code: value })
  });
  return { get, post, code, advance: ms => { time += ms; } };
}

test("private routes, source files and cross-origin posts are blocked", async t => {
  const { get, post, code } = await setup(t);
  assert.match(await (await get("/")).text(), /data-local/);
  for (const page of ["dashboard.html", "notebook.js", "record.html", "brief.html"]) {
    assert.equal((await get("/" + page)).status, 303);
  }
  assert.equal((await get("/server.js")).status, 404);
  assert.equal((await post("/login", code, "", "https://example.org")).status, 403);
});

test("code is single use and logout revokes the session", async t => {
  const { get, post, code } = await setup(t);
  const login = await post("/login", code);
  assert.equal(login.headers.get("location"), "/dashboard.html");
  const cookie = login.headers.get("set-cookie").split(";")[0];
  assert.equal((await get("/record.html", cookie)).status, 200);
  assert.match((await post("/login", code)).headers.get("location"), /invalid/);
  await post("/logout", "", cookie);
  assert.equal((await get("/record.html", cookie)).status, 303);
});

test("failed attempts are throttled and sessions expire", async t => {
  const { get, post, code, advance } = await setup(t);
  for (let i = 0; i < 5; i++) await post("/login", "bad");
  assert.match((await post("/login", code)).headers.get("location"), /limited/);
  advance(61000);
  const cookie = (await post("/login", code)).headers.get("set-cookie").split(";")[0];
  assert.equal((await get("/dashboard.html", cookie)).status, 200);
  advance(1800001);
  assert.equal((await get("/dashboard.html", cookie)).status, 303);
});
