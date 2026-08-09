const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const test = require("node:test");

const port = 3219;
const baseUrl = `http://127.0.0.1:${port}`;
let server;

test.before(async () => {
  server = spawn(process.execPath, ["server.js"], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      PORT: String(port),
      NODE_ENV: "production",
      ADMIN_USERNAME: "test-admin",
      ADMIN_PASSWORD: "test-password-not-for-production"
    },
    stdio: "ignore"
  });

  for (let attempt = 0; attempt < 30; attempt += 1) {
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) return;
    } catch (_) {
      // The server may still be starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("Test server did not start.");
});

test.after(() => {
  server?.kill();
});

test("serves health checks with security headers", async () => {
  const response = await fetch(`${baseUrl}/api/health`);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).ok, true);
  assert.match(response.headers.get("content-security-policy"), /default-src 'self'/);
});

test("blocks direct access to private data files", async () => {
  const response = await fetch(`${baseUrl}/data/quotes.json`);
  assert.equal(response.status, 404);
});

test("serves project videos with the correct media type", async () => {
  const response = await fetch(`${baseUrl}/images/v1.mp4`, { method: "HEAD" });
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /^video\/mp4/);
});

test("requires a CSRF token for protected writes", async () => {
  const login = await fetch(`${baseUrl}/api/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "test-admin", password: "test-password-not-for-production" })
  });
  assert.equal(login.status, 200);
  const session = await login.json();
  const cookie = login.headers.get("set-cookie").split(";")[0];
  const write = await fetch(`${baseUrl}/api/stock`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ name: "Unauthorized test item" })
  });
  assert.equal(write.status, 403);

  await fetch(`${baseUrl}/api/admin/logout`, {
    method: "POST",
    headers: { Cookie: cookie, "X-CSRF-Token": session.csrfToken }
  });
});
