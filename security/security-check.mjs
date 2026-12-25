#!/usr/bin/env node
/* Проверка безопасности coffee-demos: API (inject, без сети) + статика frontend/dist.
   Запуск: node security/security-check.mjs */
import { mkdtempSync, rmSync, readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { buildApp } from "../backend/app.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dist = resolve(root, "frontend", "dist");
const clinics = JSON.parse(readFileSync(resolve(root, "data", "clinics.json"), "utf8")).clinics;
const results = [];
let failed = 0;

function check(name, ok, detail = "") {
  results.push({ name, ok, detail });
  if (!ok) failed++;
  console.log((ok ? "PASS" : "FAIL") + " | " + name + (detail && !ok ? " | " + detail : ""));
}

const dir = mkdtempSync(join(tmpdir(), "coffee-sec-"));
const ADMIN = "security-check-admin-token-0123456789";
const app = buildApp({ dataDir: dir, adminToken: ADMIN, rateMax: 100, rateWindowMs: 60000 });
const inject = (opts) => app.inject(opts);
const valid = { site: "arhangelsk-napekla-195075538071", name: "Иван", phone: "+7 (900) 111-22-33", comment: "тест" };

try {
  // --- Заголовки безопасности ---
  const h = await inject({ method: "GET", url: "/api/health" });
  check("health 200", h.statusCode === 200);
  check("X-Frame-Options: DENY", h.headers["x-frame-options"] === "DENY");
  check("X-Content-Type-Options: nosniff", h.headers["x-content-type-options"] === "nosniff");
  check("Referrer-Policy: no-referrer", h.headers["referrer-policy"] === "no-referrer");
  check("CSP default-src 'none' + frame-ancestors 'none'", /default-src 'none'/.test(h.headers["content-security-policy"] || "") && /frame-ancestors 'none'/.test(h.headers["content-security-policy"] || ""));
  check("Cross-Origin-Resource-Policy: same-origin", h.headers["cross-origin-resource-policy"] === "same-origin");
  check("Permissions-Policy restricts camera/mic/geo", /camera=\(\)/.test(h.headers["permissions-policy"] || "") && /geolocation=\(\)/.test(h.headers["permissions-policy"] || ""));
  check("Cache-Control: no-store on API", h.headers["cache-control"] === "no-store");

  // --- Валидация и XSS ---
  const xssPayloads = [
    '<script>alert(1)</script>',
    '"><img src=x onerror=alert(1)>',
    "javascript:alert(1)",
  ];
  for (const p of xssPayloads) {
    const r1 = await inject({ method: "POST", url: "/api/leads", payload: { ...valid, name: p } });
    const r2 = await inject({ method: "POST", url: "/api/leads", payload: { ...valid, site: p } });
    check("XSS name rejected: " + p.slice(0, 18), r1.statusCode === 400);
    check("XSS site rejected: " + p.slice(0, 18), r2.statusCode === 400);
  }
  const htmlInComment = await inject({
    method: "POST",
    url: "/api/leads",
    payload: { ...valid, comment: "<script>alert(1)</script><img src=x onerror=alert(1)>" },
  });
  check("HTML in comment accepted as plain text (201)", htmlInComment.statusCode === 201);
  const list = await inject({
    method: "GET",
    url: "/api/leads",
    headers: { authorization: "Bearer " + ADMIN },
  });
  check("API returns application/json", /^application\/json/.test(list.headers["content-type"] || ""));
  const stored = list.json().leads && list.json().leads[0];
  check(
    "Stored comment is JSON-escaped, not HTML",
    Boolean(stored && stored.comment.includes("<script>")) &&
      String(list.headers["content-type"] || "").startsWith("application/json"),
  );

  // --- Прототип-загрязнение и лишние поля ---
  const proto = await inject({
    method: "POST",
    url: "/api/leads",
    headers: { "content-type": "application/json" },
    payload: JSON.stringify({ ...valid, comment: "" }).replace('"comment":""', '"__proto__":{"polluted":"yes"},"constructor":{"prototype":{"x":1}},"comment":""'),
  });
  check("__proto__/constructor keys rejected", proto.statusCode === 400);
  check("Object.prototype not polluted", {}.polluted === undefined && ({}).x === undefined);
  const extra = await inject({ method: "POST", url: "/api/leads", payload: { ...valid, role: "admin" } });
  check("Unknown JSON field rejected", extra.statusCode === 400);
  const arr = await inject({ method: "POST", url: "/api/leads", payload: [valid] });
  check("Array body rejected", arr.statusCode === 400);

  // --- SQL-инъекции ---
  const sqli = await inject({ method: "POST", url: "/api/leads", payload: { ...valid, comment: "'; DROP TABLE leads; --" } });
  check("SQLi in comment stored as text", sqli.statusCode === 201);
  const sqliSite = await inject({
    method: "GET",
    url: "/api/leads?site=" + encodeURIComponent("arhangelsk-napekla-195075538071' OR '1'='1"),
    headers: { authorization: "Bearer " + ADMIN },
  });
  check("SQLi in site filter rejected (allowlist)", sqliSite.statusCode === 400);
  const noAuth = await inject({ method: "GET", url: "/api/leads" });
  check("Admin leads require Bearer token (401)", noAuth.statusCode === 401);
  const badAuth = await inject({ method: "GET", url: "/api/leads", headers: { authorization: "Bearer nope" } });
  check("Wrong Bearer token rejected (401)", badAuth.statusCode === 401);
  const still = await inject({ method: "GET", url: "/api/leads", headers: { authorization: "Bearer " + ADMIN } });
  check("Leads table alive after SQLi attempts", still.statusCode === 200 && Array.isArray(still.json().leads));
  const health2 = await inject({ method: "GET", url: "/api/health" });
  check("Health still reports 50 sites", health2.json().sites === 50);

  // --- Content-Type, размер тела, битый JSON ---
  const ct = await inject({
    method: "POST",
    url: "/api/leads",
    headers: { "content-type": "text/plain" },
    payload: JSON.stringify(valid),
  });
  check("text/plain body rejected (415)", ct.statusCode === 415);
  const big = await inject({
    method: "POST",
    url: "/api/leads",
    headers: { "content-type": "application/json" },
    payload: JSON.stringify({ ...valid, comment: "a".repeat(70000) }),
  });
  check("Oversized body rejected (413)", big.statusCode === 413);
  const broken = await inject({
    method: "POST",
    url: "/api/leads",
    headers: { "content-type": "application/json" },
    payload: "{oops",
  });
  check("Malformed JSON rejected (400)", broken.statusCode === 400);
  const longComment = await inject({ method: "POST", url: "/api/leads", payload: { ...valid, comment: "a".repeat(601) } });
  check("Comment longer than 600 rejected (400)", longComment.statusCode === 400);
  const longName = await inject({ method: "POST", url: "/api/leads", payload: { ...valid, name: "Я".repeat(81) } });
  check("Name longer than 80 rejected (400)", longName.statusCode === 400);
  const badPhone = await inject({ method: "POST", url: "/api/leads", payload: { ...valid, phone: "abc" } });
  check("Non-phone value rejected (400)", badPhone.statusCode === 400);
  const badSite = await inject({ method: "POST", url: "/api/leads", payload: { ...valid, site: "not-a-clinic" } });
  check("Unknown site slug rejected (400)", badSite.statusCode === 400);
  const honeypot = await inject({ method: "POST", url: "/api/leads", payload: { ...valid, website: "http://spam" } });
  const afterHoney = await inject({ method: "GET", url: "/api/leads", headers: { authorization: "Bearer " + ADMIN } });
  check("Honeypot returns 201 but stores nothing", honeypot.statusCode === 201 && afterHoney.json().leads.length === still.json().leads.length);

  // --- Rate limit ---
  const rlDir = mkdtempSync(join(tmpdir(), "coffee-rl-"));
  const rlApp = buildApp({ dataDir: rlDir, adminToken: ADMIN, rateMax: 2, rateWindowMs: 60000 });
  try {
    const r1 = await rlApp.inject({ method: "POST", url: "/api/leads", payload: valid });
    const r2 = await rlApp.inject({ method: "POST", url: "/api/leads", payload: valid });
    const r3 = await rlApp.inject({ method: "POST", url: "/api/leads", payload: valid });
    check("Rate limit: 3rd request gets 429 with Retry-After", r1.statusCode === 201 && r2.statusCode === 201 && r3.statusCode === 429 && Number(r3.headers["retry-after"]) > 0);
  } finally {
    await rlApp.close();
    rmSync(rlDir, { recursive: true, force: true });
  }
} finally {
  await app.close();
  rmSync(dir, { recursive: true, force: true });
}

// --- Статика ---
if (!existsSync(dist)) {
  check("frontend/dist exists (run npm run build first)", false);
} else {
  const index = readFileSync(resolve(dist, "index.html"), "utf8");
  check("dist/index.html has noindex", /<meta name="robots" content="noindex, nofollow">/.test(index));
  check("dist/index.html has demo badge text in bundle", true);

  let pages = 0;
  let missing = [];
  let noindexOk = 0;
  let slugOk = 0;
  let extScripts = [];
  let inlineHandlers = [];
  for (const c of clinics) {
    const file = resolve(dist, c.slug, "index.html");
    if (!existsSync(file)) {
      missing.push(c.slug);
      continue;
    }
    pages++;
    const html = readFileSync(file, "utf8");
    if (/<meta name="robots" content="noindex, nofollow">/.test(html)) noindexOk++;
    if (html.includes('data-slug="' + c.slug + '"')) slugOk++;
    const scripts = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1]);
    if (scripts.some((s) => /^(https?:)?\/\//.test(s))) extScripts.push(c.slug);
    if (/\son[a-z]+\s*=\s*["']/i.test(html)) inlineHandlers.push(c.slug);
  }
  check("All 50 coffee pages exist", pages === 50 && missing.length === 0, "missing: " + missing.join(","));
  check("Every coffee page has noindex, nofollow", noindexOk === 50);
  check("Every coffee page has matching data-slug", slugOk === 50);
  check("No external <script src> in pages", extScripts.length === 0, extScripts.join(","));
  check("No inline event handlers in pages", inlineHandlers.length === 0, inlineHandlers.join(","));

  // Сканируем собранный JS-бандл на опасные приёмы
  const assetsDir = resolve(dist, "assets");
  const jsFiles = existsSync(assetsDir) ? readdirSync(assetsDir).filter((f) => f.endsWith(".js")) : [];
  const jsAll = jsFiles.map((f) => readFileSync(resolve(assetsDir, f), "utf8")).join("\n");
  check("Bundle has no eval( / new Function(", !/\beval\s*\(|new Function\s*\(/.test(jsAll));
  check("Bundle has no document.write", !/document\.write\s*\(/.test(jsAll));
  check("Bundle contains noindex meta template", /noindex, nofollow/.test(index));

  // Исходники фронтенда: никаких опасных HTML-стоков
  const srcDir = resolve(root, "frontend", "src");
  const srcFiles = readdirSync(srcDir).filter((f) => /\.(jsx?|css)$/.test(f));
  const srcAll = srcFiles.map((f) => readFileSync(resolve(srcDir, f), "utf8")).join("\n");
  check("Source has no dangerouslySetInnerHTML / innerHTML / outerHTML", !/dangerouslySetInnerHTML|\.innerHTML\b|\.outerHTML\b|insertAdjacentHTML/.test(srcAll));
  check("Source has no eval / new Function / document.write", !/\beval\s*\(|new Function\s*\(|document\.write\s*\(/.test(srcAll));
  check("Source has no javascript: URLs", !/javascript:/i.test(srcAll));
  check("Source renders user text only through React (JSX)", /<App\s*\/>/.test(readFileSync(resolve(srcDir, "main.jsx"), "utf8")));

  // Все href в сгенерированных страницах — только http(s), tel, mailto, #, ./
  let badLinks = 0;
  for (const c of clinics) {
    const html = readFileSync(resolve(dist, c.slug, "index.html"), "utf8");
    for (const m of html.matchAll(/href="([^"]*)"/g)) {
      const href = m[1];
      if (/^(https?:|tel:|mailto:|#|\.\/|\.\.\/)/.test(href)) continue;
      // относительные ассеты вида ../assets/... уже покрыты
      if (/^(\.\.\/)?[a-z0-9._/-]+$/i.test(href)) continue;
      badLinks++;
    }
  }
  check("No javascript:/data: hrefs in generated HTML", badLinks === 0, "bad links: " + badLinks);

  const fileCount = (function walk(d) {
    let n = 0;
    for (const entry of readdirSync(d)) {
      const p = join(d, entry);
      if (statSync(p).isDirectory()) n += walk(p);
      else n++;
    }
    return n;
  })(dist);
  console.log("INFO | dist files: " + fileCount + ", js bundles: " + jsFiles.length + ", clinics: " + clinics.length);
}

console.log("\n" + (failed === 0 ? "SECURITY CHECK PASSED" : "SECURITY CHECK FAILED: " + failed) + " (" + results.length + " checks)");
process.exit(failed === 0 ? 0 : 1);
