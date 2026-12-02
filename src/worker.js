import { DurableObject } from "cloudflare:workers";
import { OPTIONS, STATUSES } from "../public/js/options.js";

/* ------------------------------------------------------------------ */
/*  Úložiště přihlášek – jeden SQLite Durable Object (žádné ID netřeba) */
/* ------------------------------------------------------------------ */
export class GTStore extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS submissions (
      id TEXT PRIMARY KEY,
      nick TEXT NOT NULL UNIQUE COLLATE NOCASE,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      data TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new',
      interview_at TEXT,
      notes TEXT
    )`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS hits (
      key TEXT NOT NULL,
      at INTEGER NOT NULL
    )`);
  }

  // Jednoduchý rate limit: max `limit` událostí za `windowMs` pro daný klíč.
  hit(key, limit, windowMs) {
    const now = Date.now();
    this.sql.exec("DELETE FROM hits WHERE at < ?", now - 24 * 3600 * 1000);
    const n = this.sql
      .exec("SELECT COUNT(*) AS n FROM hits WHERE key = ? AND at > ?", key, now - windowMs)
      .one().n;
    if (n >= limit) return false;
    this.sql.exec("INSERT INTO hits (key, at) VALUES (?, ?)", key, now);
    return true;
  }

  submit(data) {
    const now = Date.now();
    const existing = this.sql
      .exec("SELECT id FROM submissions WHERE nick = ?", data.nick)
      .toArray()[0];
    if (existing) {
      this.sql.exec(
        "UPDATE submissions SET data = ?, updated_at = ? WHERE id = ?",
        JSON.stringify(data), now, existing.id
      );
      return { id: existing.id, updated: true };
    }
    const id = crypto.randomUUID();
    this.sql.exec(
      "INSERT INTO submissions (id, nick, created_at, updated_at, data) VALUES (?, ?, ?, ?, ?)",
      id, data.nick, now, now, JSON.stringify(data)
    );
    return { id, updated: false };
  }

  list() {
    return this.sql
      .exec("SELECT * FROM submissions ORDER BY created_at DESC")
      .toArray()
      .map((r) => ({ ...r, data: JSON.parse(r.data) }));
  }

  update(id, patch) {
    const row = this.sql.exec("SELECT id FROM submissions WHERE id = ?", id).toArray()[0];
    if (!row) return false;
    if ("status" in patch)
      this.sql.exec("UPDATE submissions SET status = ? WHERE id = ?", patch.status, id);
    if ("interview_at" in patch)
      this.sql.exec("UPDATE submissions SET interview_at = ? WHERE id = ?", patch.interview_at, id);
    if ("notes" in patch)
      this.sql.exec("UPDATE submissions SET notes = ? WHERE id = ?", patch.notes, id);
    this.sql.exec("UPDATE submissions SET updated_at = ? WHERE id = ?", Date.now(), id);
    return true;
  }

  remove(id) {
    this.sql.exec("DELETE FROM submissions WHERE id = ?", id);
    return true;
  }
}

/* ------------------------------------------------------------------ */
/*  Pomocné funkce                                                     */
/* ------------------------------------------------------------------ */
const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
  });

const enc = new TextEncoder();
const b64url = (buf) =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

async function sha256(text) {
  return crypto.subtle.digest("SHA-256", enc.encode(text));
}

async function hmac(secret, text) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(await crypto.subtle.sign("HMAC", key, enc.encode(text)));
}

function safeEqual(a, b) {
  const x = enc.encode(a), y = enc.encode(b);
  if (x.length !== y.length) return false;
  return crypto.subtle.timingSafeEqual(x, y);
}

const COOKIE = "gt_admin";
const SESSION_MS = 7 * 24 * 3600 * 1000;

async function makeToken(env) {
  const payload = b64url(enc.encode(JSON.stringify({ exp: Date.now() + SESSION_MS })));
  return `${payload}.${await hmac(env.ADMIN_PASSWORD + ":gt-session", payload)}`;
}

async function isAdmin(request, env) {
  if (!env.ADMIN_PASSWORD) return false;
  const cookie = request.headers.get("cookie") || "";
  const m = cookie.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  if (!m) return false;
  const [payload, sig] = m[1].split(".");
  if (!payload || !sig) return false;
  const expected = await hmac(env.ADMIN_PASSWORD + ":gt-session", payload);
  if (!safeEqual(sig, expected)) return false;
  try {
    const { exp } = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
    return typeof exp === "number" && exp > Date.now();
  } catch {
    return false;
  }
}

const values = (group) => OPTIONS[group].map(([v]) => v);
const pick = (v, group) => (values(group).includes(v) ? v : null);
const pickMany = (arr, group) =>
  Array.isArray(arr) ? [...new Set(arr.filter((v) => values(group).includes(v)))] : [];
const text = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");

function validate(body) {
  const errors = [];
  const d = {
    nick: text(body.nick, 16),
    discord: text(body.discord, 40),
    experience: pick(body.experience, "experience"),
    modded: pick(body.modded, "modded"),
    hours: pick(body.hours, "hours"),
    days: pickMany(body.days, "days"),
    times: pickMany(body.times, "times"),
    playstyle: pick(body.playstyle, "playstyle"),
    roles: pickMany(body.roles, "roles"),
    hosting: pick(body.hosting, "hosting"),
    budget: pick(body.budget, "budget"),
    alwaysOn: pick(body.alwaysOn, "alwaysOn"),
    ram: pick(body.ram, "ram"),
    canHost: pick(body.canHost, "canHost"),
    education: pick(body.education, "education"),
    waiver: body.waiver === true,
    consent: body.consent === true,
    note: text(body.note, 800),
  };
  if (!/^[A-Za-z0-9_]{3,16}$/.test(d.nick)) errors.push("nick");
  for (const k of ["experience", "modded", "hours", "playstyle", "hosting", "budget", "alwaysOn", "ram", "canHost", "education"])
    if (!d[k]) errors.push(k);
  if (!d.days.length) errors.push("days");
  if (!d.times.length) errors.push("times");
  if (!d.waiver) errors.push("waiver");
  if (!d.consent) errors.push("consent");
  return { d, errors };
}

const store = (env) => env.STORE.get(env.STORE.idFromName("main"));

async function clientKey(request) {
  const ip = request.headers.get("cf-connecting-ip") || "local";
  return b64url(await sha256("gtnh:" + ip)).slice(0, 22);
}

/* ------------------------------------------------------------------ */
/*  API                                                                */
/* ------------------------------------------------------------------ */
async function handleApi(request, env, url) {
  const path = url.pathname;
  const method = request.method;
  const db = store(env);

  // Odeslání přihlášky
  if (path === "/api/apply" && method === "POST") {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") return json({ error: "Neplatná data." }, 400);
    if (body.website) return json({ ok: true }); // honeypot pro boty
    const { d, errors } = validate(body);
    if (errors.length) return json({ error: "Vyplň prosím všechna povinná pole.", fields: errors }, 400);
    if (!(await db.hit("apply:" + (await clientKey(request)), 8, 3600 * 1000)))
      return json({ error: "Moc pokusů najednou, zkus to za chvíli." }, 429);
    const res = await db.submit(d);
    return json({ ok: true, updated: res.updated });
  }

  // Přihlášení admina
  if (path === "/api/admin/login" && method === "POST") {
    if (!env.ADMIN_PASSWORD)
      return json({ error: "Na serveru není nastavené heslo (secret ADMIN_PASSWORD)." }, 500);
    const key = "login:" + (await clientKey(request));
    if (!(await db.hit(key, 10, 15 * 60 * 1000)))
      return json({ error: "Příliš mnoho pokusů, zkus to za 15 minut." }, 429);
    const body = await request.json().catch(() => ({}));
    const given = b64url(await sha256(String(body.password || "")));
    const real = b64url(await sha256(env.ADMIN_PASSWORD));
    if (!safeEqual(given, real)) return json({ error: "Špatné heslo." }, 401);
    const token = await makeToken(env);
    return json({ ok: true }, 200, {
      "set-cookie": `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_MS / 1000}`,
    });
  }

  if (path === "/api/admin/logout" && method === "POST") {
    return json({ ok: true }, 200, {
      "set-cookie": `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`,
    });
  }

  if (path.startsWith("/api/admin/")) {
    if (!(await isAdmin(request, env))) return json({ error: "Nepřihlášen." }, 401);

    if (path === "/api/admin/me") return json({ ok: true });

    if (path === "/api/admin/submissions" && method === "GET") return json({ items: await db.list() });

    const m = path.match(/^\/api\/admin\/submissions\/([0-9a-f-]{36})$/);
    if (m && method === "PATCH") {
      const body = await request.json().catch(() => ({}));
      const patch = {};
      if ("status" in body) {
        if (!STATUSES.some(([v]) => v === body.status)) return json({ error: "Neplatný stav." }, 400);
        patch.status = body.status;
      }
      if ("interview_at" in body) patch.interview_at = text(body.interview_at, 40) || null;
      if ("notes" in body) patch.notes = text(body.notes, 2000);
      const ok = await db.update(m[1], patch);
      return ok ? json({ ok: true }) : json({ error: "Nenalezeno." }, 404);
    }
    if (m && method === "DELETE") {
      await db.remove(m[1]);
      return json({ ok: true });
    }
    return json({ error: "Nenalezeno." }, 404);
  }

  return json({ error: "Nenalezeno." }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      try {
        return await handleApi(request, env, url);
      } catch (err) {
        console.error(err);
        return json({ error: "Chyba serveru." }, 500);
      }
    }
    return env.ASSETS.fetch(request);
  },
};
