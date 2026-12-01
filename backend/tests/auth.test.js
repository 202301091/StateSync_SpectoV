import test from "node:test";
import assert from "node:assert/strict";
import app from "../src/app.js";

function startTestServer() {
  return new Promise((resolve) => {
    const server = app.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

test("Auth API HTTP validation, protection, CORS, and logout", async (t) => {
  const { server, baseUrl } = await startTestServer();
  t.after(() => server.close());

  await t.test("POST /api/auth/signup rejects invalid payload with 400", async () => {
    const res = await fetch(`${baseUrl}/api/auth/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "A", email: "not-an-email", password: "123" }),
    });
    const body = await res.json();
    assert.equal(res.status, 400);
    assert.equal(body.success, false);
    assert.ok(Array.isArray(body.details));
    assert.ok(body.details.length >= 2);
  });

  await t.test("POST /api/auth/login rejects missing password with 400", async () => {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "user@example.com", password: "" }),
    });
    const body = await res.json();
    assert.equal(res.status, 400);
    assert.equal(body.success, false);
  });

  await t.test("GET /api/auth/me rejects unauthenticated requests with 401", async () => {
    const res = await fetch(`${baseUrl}/api/auth/me`);
    const body = await res.json();
    assert.equal(res.status, 401);
    assert.equal(body.success, false);
  });

  await t.test("GET /api/auth/me rejects tampered token with 401", async () => {
    const res = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: "Bearer invalid.jwt.token" },
    });
    const body = await res.json();
    assert.equal(res.status, 401);
    assert.equal(body.success, false);
  });

  await t.test("POST /api/auth/logout returns 200 and clears cookie", async () => {
    const res = await fetch(`${baseUrl}/api/auth/logout`, {
      method: "POST",
      headers: { Origin: "http://localhost:3000" },
    });
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.success, true);
    assert.equal(res.headers.get("access-control-allow-credentials"), "true");
    const setCookie = res.headers.get("set-cookie") || "";
    assert.match(setCookie, /statesync_token=;/);
  });
});
