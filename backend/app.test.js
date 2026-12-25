import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildApp } from "./app.js";

function makeApp(opts = {}) {
  const dir = mkdtempSync(join(tmpdir(), "coffee-leads-"));
  const app = buildApp({
    dataDir: dir,
    adminToken: "test-admin-token-0123456789",
    rateMax: 100,
    ...opts,
  });
  return {
    app,
    dir,
    async close() {
      await app.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

const VALID = {
  site: "arhangelsk-napekla-195075538071",
  name: "Анна",
  phone: "+7 (900) 123-45-67",
  comment: "Удобно после 18:00",
};

test("health reports ok and 50 sites", async () => {
  const ctx = makeApp();
  try {
    const res = await ctx.app.inject({ method: "GET", url: "/api/health" });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.json(), { status: "ok", sites: 50 });
  } finally {
    await ctx.close();
  }
});

test("security headers are set on every response", async () => {
  const ctx = makeApp();
  try {
    const res = await ctx.app.inject({ method: "GET", url: "/api/health" });
    assert.equal(res.headers["x-frame-options"], "DENY");
    assert.equal(res.headers["x-content-type-options"], "nosniff");
    assert.equal(res.headers["referrer-policy"], "no-referrer");
    assert.equal(res.headers["cross-origin-resource-policy"], "same-origin");
    assert.match(res.headers["content-security-policy"], /default-src 'none'/);
    assert.match(res.headers["content-security-policy"], /frame-ancestors 'none'/);
    assert.match(res.headers["permissions-policy"], /camera=\(\)/);
    assert.equal(res.headers["cache-control"], "no-store");
  } finally {
    await ctx.close();
  }
});

test("valid lead is stored and visible to admin", async () => {
  const ctx = makeApp();
  try {
    const created = await ctx.app.inject({ method: "POST", url: "/api/leads", payload: VALID });
    assert.equal(created.statusCode, 201);
    assert.equal(created.json().ok, true);
    assert.equal(typeof created.json().id, "number");

    const denied = await ctx.app.inject({ method: "GET", url: "/api/leads" });
    assert.equal(denied.statusCode, 401);

    const wrong = await ctx.app.inject({
      method: "GET",
      url: "/api/leads",
      headers: { authorization: "Bearer wrong-token-0123456789" },
    });
    assert.equal(wrong.statusCode, 401);

    const list = await ctx.app.inject({
      method: "GET",
      url: "/api/leads?site=arhangelsk-napekla-195075538071",
      headers: { authorization: "Bearer test-admin-token-0123456789" },
    });
    assert.equal(list.statusCode, 200);
    const leads = list.json().leads;
    assert.equal(leads.length, 1);
    assert.equal(leads[0].site, "arhangelsk-napekla-195075538071");
    assert.equal(leads[0].name, "Анна");
    assert.equal(leads[0].phone, "79001234567");
    assert.equal(leads[0].comment, "Удобно после 18:00");

    const otherSite = await ctx.app.inject({
      method: "GET",
      url: "/api/leads?site=bryansk-mikale-1120841244",
      headers: { authorization: "Bearer test-admin-token-0123456789" },
    });
    assert.equal(otherSite.json().leads.length, 0);
  } finally {
    await ctx.close();
  }
});

test("rejects invalid payloads with 400 and does not store them", async () => {
  const ctx = makeApp();
  const cases = [
    { ...VALID, site: "unknown-site" },
    { ...VALID, site: "<script>alert(1)</script>" },
    { ...VALID, name: "<script>alert(1)</script>" },
    { ...VALID, name: "A" },
    { ...VALID, phone: "123" },
    { ...VALID, phone: "89001234567; DROP TABLE leads" },
    { ...VALID, comment: "x".repeat(601) },
    { ...VALID, comment: 42 },
    { ...VALID, extra: "field" },
  ];
  for (const payload of cases) {
    const res = await ctx.app.inject({ method: "POST", url: "/api/leads", payload });
    assert.equal(res.statusCode, 400, JSON.stringify(payload));
    assert.deepEqual(res.json(), { error: "bad_request" });
  }
  const proto = await ctx.app.inject({
    method: "POST",
    url: "/api/leads",
    headers: { "content-type": "application/json" },
    payload: JSON.stringify({ ...VALID, __proto__: { polluted: true } }).replace(
      '"comment"',
      '"__proto__":{"polluted":true},"comment"',
    ),
  });
  assert.equal(proto.statusCode, 400);
  assert.equal({}.polluted, undefined);
  const list = await ctx.app.inject({
    method: "GET",
    url: "/api/leads",
    headers: { authorization: "Bearer test-admin-token-0123456789" },
  });
  assert.equal(list.json().leads.length, 0);
});

test("accepts array-wrapped JSON? no: body must be a plain object", async () => {
  const ctx = makeApp();
  try {
    const res = await ctx.app.inject({ method: "POST", url: "/api/leads", payload: [VALID] });
    assert.equal(res.statusCode, 400);
  } finally {
    await ctx.close();
  }
});

test("wrong content type gets 415, oversized body gets 413", async () => {
  const ctx = makeApp();
  try {
    const form = await ctx.app.inject({
      method: "POST",
      url: "/api/leads",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      payload: "site=arhangelsk-napekla-195075538071&name=A&phone=1",
    });
    assert.equal(form.statusCode, 415);

    const huge = await ctx.app.inject({
      method: "POST",
      url: "/api/leads",
      headers: { "content-type": "application/json" },
      payload: JSON.stringify({ ...VALID, comment: "a".repeat(20000) }),
    });
    assert.equal(huge.statusCode, 413);

    const broken = await ctx.app.inject({
      method: "POST",
      url: "/api/leads",
      headers: { "content-type": "application/json" },
      payload: "{not json",
    });
    assert.equal(broken.statusCode, 400);
  } finally {
    await ctx.close();
  }
});

test("honeypot submissions are silently accepted but not stored", async () => {
  const ctx = makeApp();
  try {
    const res = await ctx.app.inject({
      method: "POST",
      url: "/api/leads",
      payload: { ...VALID, website: "http://spam.example" },
    });
    assert.equal(res.statusCode, 201);
    assert.equal(res.json().ok, true);
    const list = await ctx.app.inject({
      method: "GET",
      url: "/api/leads",
      headers: { authorization: "Bearer test-admin-token-0123456789" },
    });
    assert.equal(list.json().leads.length, 0);
  } finally {
    await ctx.close();
  }
});

test("rate limit returns 429 with Retry-After", async () => {
  const ctx = makeApp({ rateMax: 2, rateWindowMs: 60000 });
  try {
    const first = await ctx.app.inject({ method: "POST", url: "/api/leads", payload: VALID });
    const second = await ctx.app.inject({ method: "POST", url: "/api/leads", payload: VALID });
    const third = await ctx.app.inject({ method: "POST", url: "/api/leads", payload: VALID });
    assert.equal(first.statusCode, 201);
    assert.equal(second.statusCode, 201);
    assert.equal(third.statusCode, 429);
    assert.deepEqual(third.json(), { error: "too_many_requests" });
    assert.ok(Number(third.headers["retry-after"]) > 0);
  } finally {
    await ctx.close();
  }
});

test("admin endpoint is disabled when no token is configured", async () => {
  const ctx = makeApp({ adminToken: "" });
  try {
    const res = await ctx.app.inject({
      method: "GET",
      url: "/api/leads",
      headers: { authorization: "Bearer " },
    });
    assert.equal(res.statusCode, 404);
  } finally {
    await ctx.close();
  }
});

test("SQL injection payloads stay data and unknown routes are 404", async () => {
  const ctx = makeApp();
  try {
    const sqli = "' OR 1=1; DROP TABLE leads; --";
    const res = await ctx.app.inject({
      method: "POST",
      url: "/api/leads",
      payload: { ...VALID, comment: sqli },
    });
    assert.equal(res.statusCode, 201);
    const list = await ctx.app.inject({
      method: "GET",
      url: "/api/leads",
      headers: { authorization: "Bearer test-admin-token-0123456789" },
    });
    assert.equal(list.json().leads.length, 1);
    assert.equal(list.json().leads[0].comment, sqli);

    const badSite = await ctx.app.inject({
      method: "GET",
      url: "/api/leads?site=" + encodeURIComponent("arhangelsk-napekla-195075538071' OR '1'='1"),
      headers: { authorization: "Bearer test-admin-token-0123456789" },
    });
    assert.equal(badSite.statusCode, 400);

    const missing = await ctx.app.inject({ method: "GET", url: "/api/nope" });
    assert.equal(missing.statusCode, 404);
    assert.deepEqual(missing.json(), { error: "not_found" });

    const health = await ctx.app.inject({ method: "GET", url: "/api/health" });
    assert.equal(health.json().sites, 50);
  } finally {
    await ctx.close();
  }
});
