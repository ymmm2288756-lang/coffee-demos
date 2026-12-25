import Fastify from "fastify";
import { DatabaseSync } from "node:sqlite";
import {
  mkdirSync,
  existsSync,
  readFileSync,
  writeFileSync,
  chmodSync,
} from "node:fs";
import { randomBytes, createHash, timingSafeEqual } from "node:crypto";
import { resolve } from "node:path";

const posix = process.platform !== "win32";
const lock = (path, mode) => {
  if (posix) {
    try {
      chmodSync(path, mode);
    } catch {}
  }
};

const defaultDir = resolve(import.meta.dirname, "data");
const clinicsFile = resolve(import.meta.dirname, "..", "data", "clinics.json");
const clinicList = JSON.parse(readFileSync(clinicsFile, "utf8")).clinics;
const clinicSlugs = new Set(clinicList.map((c) => c.slug));

/* IP для rate limit: по умолчанию только сокет, X-Forwarded-For не доверяем */
function limiter(limit, windowMs) {
  const hits = new Map();
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [id, entry] of hits) if (entry.reset <= now) hits.delete(id);
  }, 60000);
  timer.unref();
  return {
    hit(id) {
      const now = Date.now();
      let entry = hits.get(id);
      if (!entry || entry.reset <= now) {
        entry = { count: 0, reset: now + windowMs };
        hits.set(id, entry);
      }
      entry.count++;
      return entry.count > limit ? Math.ceil((entry.reset - now) / 1000) : 0;
    },
    stop() {
      clearInterval(timer);
    },
  };
}

const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const cleanText = (v) => v.replace(CONTROL_CHARS, "").replace(/[ \t]+/g, " ").trim();
const sha256 = (v) => createHash("sha256").update(String(v)).digest();

function normalizePhone(v) {
  const raw = v.trim();
  if (!/^[+\d][\d\s().-]{8,24}$/.test(raw)) return null;
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 15) return null;
  if (raw.includes("+") && !raw.startsWith("+")) return null;
  return digits;
}

export function buildApp(opts = {}) {
  const dataDir = opts.dataDir || process.env.DATA_DIR || defaultDir;
  mkdirSync(dataDir, { recursive: true, mode: 0o700 });
  lock(dataDir, 0o700);

  let adminToken = (opts.adminToken ?? process.env.ADMIN_TOKEN ?? "").trim();
  if (!adminToken) {
    const tokenFile = dataDir + "/admin-token.txt";
    if (!existsSync(tokenFile)) {
      writeFileSync(tokenFile, randomBytes(24).toString("hex"), { mode: 0o600 });
    }
    lock(tokenFile, 0o600);
    adminToken = readFileSync(tokenFile, "utf8").trim();
  }
  const adminHash = sha256(adminToken);
  let adminEnabled = adminToken.length >= 16;
  if (opts.adminToken === "" || process.env.ADMIN_TOKEN === "") adminEnabled = false;

  const dbPath = opts.dbPath || dataDir + "/requests.sqlite";
  const db = new DatabaseSync(dbPath);
  lock(dbPath, 0o600);
  db.exec(`CREATE TABLE IF NOT EXISTS leads (
    id INTEGER PRIMARY KEY,
    created TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    site TEXT NOT NULL,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    comment TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'new'
  )`);
  db.exec("CREATE INDEX IF NOT EXISTS idx_leads_site_created ON leads(site, created)");
  const insertLead = db.prepare(
    "INSERT INTO leads (site, name, phone, comment) VALUES (?, ?, ?, ?)",
  );
  const selectLeads = db.prepare(
    "SELECT id, created, site, name, phone, comment, status FROM leads ORDER BY id DESC LIMIT 200",
  );
  const selectLeadsBySite = db.prepare(
    "SELECT id, created, site, name, phone, comment, status FROM leads WHERE site = ? ORDER BY id DESC LIMIT 200",
  );

  const rateMax = Number(opts.rateMax ?? process.env.RATE_LIMIT_MAX ?? 12);
  const rateWindow = Number(opts.rateWindowMs ?? process.env.RATE_LIMIT_WINDOW_MS ?? 10 * 60000);
  const leadLimit = limiter(
    Number.isFinite(rateMax) && rateMax > 0 ? rateMax : 12,
    Number.isFinite(rateWindow) && rateWindow > 0 ? rateWindow : 10 * 60000,
  );

  const app = Fastify({
    bodyLimit: 4096,
    trustProxy: process.env.TRUST_PROXY === "1",
    logger: { level: process.env.LOG_LEVEL || "warn" },
    ajv: { customOptions: { coerceTypes: false, removeAdditional: false } },
  });

  app.addHook("onClose", async () => {
    leadLimit.stop();
    db.close();
  });

  app.addHook("onRequest", async (req, reply) => {
    reply.header("X-Frame-Options", "DENY");
    reply.header("X-Content-Type-Options", "nosniff");
    reply.header("Referrer-Policy", "no-referrer");
    reply.header("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    reply.header("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
    reply.header("Cache-Control", "no-store");
    reply.header("Cross-Origin-Resource-Policy", "same-origin");
    if (req.protocol === "https") {
      reply.header("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    }
  });

  app.setErrorHandler((err, req, reply) => {
    const code = Number(err.statusCode) || 500;
    if (code >= 500) {
      req.log.error({ err: err.message }, "request failed");
      return reply.code(500).send({ error: "server_error" });
    }
    return reply.code(code).send({ error: code === 413 ? "payload_too_large" : code === 415 ? "unsupported_media_type" : "bad_request" });
  });

  app.setNotFoundHandler((req, reply) => reply.code(404).send({ error: "not_found" }));

  app.get("/api/health", async () => ({ status: "ok", sites: clinicSlugs.size }));

  app.post("/api/leads", async (req, reply) => {
    const wait = leadLimit.hit(req.ip);
    if (wait) {
      reply.header("Retry-After", String(wait));
      return reply.code(429).send({ error: "too_many_requests" });
    }

    if (req.mediaType !== "application/json") {
      return reply.code(415).send({ error: "unsupported_media_type" });
    }
    const body = req.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return reply.code(400).send({ error: "bad_request" });
    }
    const allowed = new Set(["site", "name", "phone", "comment", "website"]);
    for (const key of Object.keys(body)) {
      if (!allowed.has(key)) return reply.code(400).send({ error: "bad_request" });
    }

    const site = typeof body.site === "string" ? body.site.trim() : "";
    if (!clinicSlugs.has(site)) return reply.code(400).send({ error: "bad_request" });

    const name = typeof body.name === "string" ? cleanText(body.name) : "";
    if (name.length < 2 || name.length > 80 || !/^[\p{L}\p{M}\s'.-]+$/u.test(name)) {
      return reply.code(400).send({ error: "bad_request" });
    }

    const phone = typeof body.phone === "string" ? normalizePhone(body.phone) : null;
    if (!phone) return reply.code(400).send({ error: "bad_request" });

    const rawComment = body.comment == null ? "" : body.comment;
    if (typeof rawComment !== "string") return reply.code(400).send({ error: "bad_request" });
    const comment = rawComment.replace(/\r\n/g, "\n").replace(CONTROL_CHARS, "").trim();
    if (comment.length > 600) return reply.code(400).send({ error: "bad_request" });

    const website = typeof body.website === "string" ? body.website.trim() : "";
    if (website) return reply.code(201).send({ ok: true });

    const info = insertLead.run(site, name, phone, comment);
    return reply.code(201).send({ ok: true, id: Number(info.lastInsertRowid) });
  });

  app.get("/api/leads", async (req, reply) => {
    if (!adminEnabled) return reply.code(404).send({ error: "not_found" });
    const header = req.headers.authorization || "";
    const match = /^Bearer\s+(.+)$/i.exec(header);
    if (!match) {
      reply.header("WWW-Authenticate", 'Bearer realm="leads"');
      return reply.code(401).send({ error: "unauthorized" });
    }
    const given = sha256(match[1].trim());
    if (given.length !== adminHash.length || !timingSafeEqual(given, adminHash)) {
      reply.header("WWW-Authenticate", 'Bearer realm="leads"');
      return reply.code(401).send({ error: "unauthorized" });
    }
    const site = typeof req.query?.site === "string" ? req.query.site : "";
    if (site && !clinicSlugs.has(site)) return reply.code(400).send({ error: "bad_request" });
    const rows = site ? selectLeadsBySite.all(site) : selectLeads.all();
    return reply.header("Cache-Control", "no-store").send({ leads: rows });
  });

  return app;
}
