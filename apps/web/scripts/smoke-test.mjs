import assert from "node:assert/strict";
import { spawn } from "node:child_process";

const PORT = 3011;
const BASE = `http://127.0.0.1:${PORT}`;

const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], {
  env: {
    ...process.env,
    NODE_ENV: "development",
    ALLOW_DEV_PREVIEW_DATA: "true",
    EMQX_WEBHOOK_SECRET: "test-webhook-secret",
  },
  stdio: "ignore",
});

async function waitForServer(timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(`${BASE}/api/health`);
      if (r.status === 200 || r.status === 503) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error("Next.js server did not start within timeout");
}

let passed = 0;
async function check(name, fn) {
  await fn();
  console.log(`PASS  ${name}`);
  passed += 1;
}

try {
  await waitForServer();

  await check("GET / returns 200 HTML", async () => {
    const r = await fetch(`${BASE}/`);
    assert.equal(r.status, 200);
    const html = await r.text();
    assert.ok(html.includes("AquaControl"));
  });

  await check("GET /login returns Email sign-in page (no OTP)", async () => {
    const r = await fetch(`${BASE}/login`);
    assert.equal(r.status, 200);
    const html = await r.text();
    assert.ok(html.includes("Email Address"));
  });

  await check("GET /admin redirects unauthenticated users to /login in production mode", async () => {
    const r = await fetch(`${BASE}/admin`, { redirect: "manual" });
    assert.ok(r.status === 307 || r.status === 302 || r.status === 308);
    assert.ok((r.headers.get("location") ?? "").includes("/login"));
  });

  await check("GET /api/app-version returns version manifest", async () => {
    const r = await fetch(`${BASE}/api/app-version?platform=android&currentVersion=1.3.0`);
    assert.equal(r.status, 200);
    const json = await r.json();
    assert.equal(json.latestVersion, "1.4.0");
    assert.equal(json.updateAvailable, true);
  });

  await check("GET /api/health returns valid JSON status", async () => {
    const r = await fetch(`${BASE}/api/health`);
    assert.ok(r.status === 200 || r.status === 503);
    const json = await r.json();
    assert.equal(json.service, "aquacontrol-api");
  });

  await check("GET /api/auth/me blocks unauthenticated access (401)", async () => {
    const r = await fetch(`${BASE}/api/auth/me`);
    assert.equal(r.status, 401);
  });

  await check("GET /api/devices blocks unauthenticated access (401)", async () => {
    const r = await fetch(`${BASE}/api/devices`);
    assert.equal(r.status, 401);
  });

  await check("POST /api/auth/login rejects invalid email/short password (400)", async () => {
    const r = await fetch(`${BASE}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "bad", password: "123" }),
    });
    assert.equal(r.status, 400);
  });

  await check("POST /api/emqx/auth rejects missing webhook secret (403)", async () => {
    const r = await fetch(`${BASE}/api/emqx/auth`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "x", password: "y" }),
    });
    assert.equal(r.status, 403);
  });

  await check("POST /api/emqx/acl rejects missing webhook secret (403)", async () => {
    const r = await fetch(`${BASE}/api/emqx/acl`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "x", topic: "devices/A/telemetry", action: "publish" }),
    });
    assert.equal(r.status, 403);
  });

  console.log(`\nSmoke suite finished: ${passed}/${passed} checks passed.`);
} finally {
  server.kill("SIGTERM");
}
