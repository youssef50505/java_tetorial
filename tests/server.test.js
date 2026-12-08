"use strict";

const test = require("node:test");
const assert = require("node:assert");
const { spawn } = require("node:child_process");
const http = require("node:http");
const net = require("node:net");
const path = require("node:path");
const fs = require("node:fs");
const { execFileSync } = require("node:child_process");

const ROOT = path.join(__dirname, "..");

// The server needs dist/. Build it first if this file runs on its own, so the
// two test files never depend on each other's timing.
test.before(() => {
  if (!fs.existsSync(path.join(ROOT, "dist/index.html"))) {
    execFileSync(process.execPath, ["build.mjs"], { cwd: ROOT, stdio: "pipe" });
  }
});

function freePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.unref();
    probe.on("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

async function startServer() {
  const port = await freePort();
  const child = spawn(process.execPath, ["server.mjs"], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(port), HOST: "127.0.0.1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`server did not start: ${log}`)), 10000);
    child.stdout.on("data", (chunk) => {
      log += chunk.toString();
      if (log.includes("Serving")) {
        clearTimeout(timer);
        resolve();
      }
    });
    child.stderr.on("data", (chunk) => {
      log += chunk.toString();
    });
    child.on("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`server exited with ${code}: ${log}`));
    });
  });
  return { port, stop: () => child.kill("SIGTERM") };
}

function request(port, { method = "GET", path: target = "/", headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: "127.0.0.1", port, method, path: target, headers }, (res) => {
      const chunks = [];
      res.on("data", (chunk) => chunks.push(chunk));
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    });
    req.on("error", reject);
    req.end();
  });
}

test("the production server", async (t) => {
  const server = await startServer();
  t.after(server.stop);

  await t.test("answers the health probe", async () => {
    const res = await request(server.port, { path: "/healthz" });
    assert.strictEqual(res.status, 200);
    assert.match(res.headers["content-type"], /application\/json/);
    assert.strictEqual(JSON.parse(res.body.toString()).status, "ok");
  });

  await t.test("serves the built page with an ETag", async () => {
    const res = await request(server.port, { path: "/" });
    assert.strictEqual(res.status, 200);
    assert.match(res.headers["content-type"], /text\/html/);
    assert.ok(res.headers.etag);
    assert.match(res.headers["cache-control"], /no-cache/);
    const body = res.body.toString();
    assert.ok(body.includes("Java Comprehensive Guide"));
    assert.ok(body.includes('src="assets/app.js"'));
  });

  await t.test("compresses the page when the client accepts gzip", async () => {
    const plain = await request(server.port, { path: "/" });
    const gzipped = await request(server.port, { path: "/", headers: { "accept-encoding": "gzip" } });
    assert.strictEqual(gzipped.headers["content-encoding"], "gzip");
    assert.ok(gzipped.body.length < plain.body.length, "gzip did not shrink the response");
  });

  await t.test("revalidates with If-None-Match", async () => {
    const first = await request(server.port, { path: "/" });
    const again = await request(server.port, { path: "/", headers: { "if-none-match": first.headers.etag } });
    assert.strictEqual(again.status, 304);
    assert.strictEqual(again.body.length, 0);
  });

  await t.test("serves hashed assets and fonts with long-lived caching", async () => {
    for (const [target, type] of [
      ["/assets/app.js", /javascript/],
      ["/assets/style.css", /text\/css/],
      ["/fonts/cairo-arabic.woff2", /font\/woff2/],
      ["/fonts/fonts.css", /text\/css/],
    ]) {
      const res = await request(server.port, { path: target });
      assert.strictEqual(res.status, 200, `${target} returned ${res.status}`);
      assert.match(res.headers["content-type"], type, `${target} content-type was ${res.headers["content-type"]}`);
      assert.match(res.headers["cache-control"], /immutable/, `${target} is not cacheable`);
      assert.ok(res.body.length > 0);
    }
  });

  await t.test("rejects unknown paths and non-read methods", async () => {
    const missing = await request(server.port, { path: "/does-not-exist" });
    assert.strictEqual(missing.status, 404);
    const post = await request(server.port, { method: "POST", path: "/" });
    assert.strictEqual(post.status, 405);
    assert.strictEqual(post.headers.allow, "GET, HEAD");
  });

  await t.test("refuses to escape the build directory", async () => {
    const res = await request(server.port, { path: "/../package.json" });
    assert.notStrictEqual(res.status, 200);
  });
});
