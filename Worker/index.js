import { ensureDb } from "./db.js";
import * as G from "./lib.js";

// ---------------------------------------------------------------------------
// small helpers
// ---------------------------------------------------------------------------
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...headers,
    },
  });
}

async function readJson(request) {
  try {
    const body = await request.json();
    return body && typeof body === "object" ? body : {};
  } catch {
    throw new HttpError(400, "That request didn't make sense.");
  }
}

const nowIso = () => new Date().toISOString();

function toHex(bytes) {
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function randomHex(bytes = 32) {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return toHex(buf);
}

function randomCode() {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return String(100000 + (buf[0] % 900000));
}

async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return toHex(digest);
}

// ---------------------------------------------------------------------------
// passwords
// ---------------------------------------------------------------------------
const PBKDF2_ITERATIONS = 100000;

async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: PBKDF2_ITERATIONS, hash: "SHA-256" },
    key,
    256
  );
  return `pbkdf2$${PBKDF2_ITERATIONS}$${toHex(salt)}$${toHex(bits)}`;
}

async function verifyPassword(password, stored) {
  try {
    const [scheme, iterStr, saltHex, hashHex] = String(stored).split("$");
    if (scheme !== "pbkdf2") return false;
    const salt = new Uint8Array(saltHex.match(/.{2}/g).map((h) => parseInt(h, 16)));
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(password),
      "PBKDF2",
      false,
      ["deriveBits"]
    );
    const bits = await crypto.subtle.deriveBits(
      { name: "PBKDF2", salt, iterations: Number(iterStr), hash: "SHA-256" },
      key,
      256
    );
    const candidate = toHex(bits);
    if (candidate.length !== hashHex.length) return false;
    let diff = 0;
    for (let i = 0; i < candidate.length; i++) {
      diff |= candidate.charCodeAt(i) ^ hashHex.charCodeAt(i);
    }
    return diff === 0;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// mappers (DB snake_case -> client camelCase)
// ---------------------------------------------------------------------------
const mapUser = (u) => ({
  id: u.id,
  email: u.email,
  fullName: u.full_name || "",
  role: u.role,
  mfaEnabled: !!u.mfa_enabled,
});

const mapPlayer = (p) => ({
  id: p.id,
  userId: p.user_id,
  displayName: p.display_name || "Player",
  avatarUrl: p.avatar_url || null,
  xp: p.xp,
  level: p.level,
  streak: p.streak,
  bestStreak: p.best_streak,
  completedCount: p.completed_count,
  photoCount: p.photo_count,
  lastCompletedDate: p.last_completed_date || null,
});

const mapDare = (d) => ({
  id: d.id,
  title: d.title,
  category: d.category,
  difficulty: d.difficulty,
  points: d.points,
  isDaily: !!d.is_daily,
  active: !!d.active,
  createdAt: d.created_at,
});

const mapAssignment = (a) => ({
  id: a.id,
  userId: a.user_id,
  dareId: a.dare_id,
  dareTitle: a.dare_title,
  category: a.category,
  difficulty: a.difficulty,
  points: a.points,
  kind: a.kind,
  status: a.status,
  assignedDate: a.assigned_date,
  completedDate: a.completed_date || null,
  pointsEarned: a.points_earned || 0,
  photoBonus: a.photo_bonus || 0,
  photoUrl: a.photo_url || null,
  caption: a.caption || null,
  idempotencyKey: a.idempotency_key || null,
});

const mapCompletion = (c) => ({
  id: c.id,
  userId: c.user_id,
  userName: c.user_name || "Player",
  userAvatar: c.user_avatar || null,
  dareTitle: c.dare_title,
  category: c.category,
  difficulty: c.difficulty,
  points: c.points,
  photoUrl: c.photo_url || null,
  caption: c.caption || null,
  createdAt: c.created_at,
});

// ---------------------------------------------------------------------------
// auth helpers
// ---------------------------------------------------------------------------
const SESSION_DAYS = 30;
const isDev = (env) => env.APP_ENV !== "production";
const secureRequest = (request) => new URL(request.url).protocol === "https:";

function parseCookies(request) {
  const header = request.headers.get("cookie") || "";
  const out = {};
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

function sessionCookie(request, token, maxAge = SESSION_DAYS * 86400) {
  const bits = [
    `dare_session=${token}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAge}`,
  ];
  if (secureRequest(request)) bits.push("Secure");
  return bits.join("; ");
}

function bearerToken(request) {
  const header = request.headers.get("authorization") || "";
  const m = /^Bearer\s+([A-Za-z0-9._-]+)$/i.exec(header.trim());
  return m ? m[1] : "";
}

async function createSession(env, request, userId) {
  const token = randomHex(32);
  const tokenHash = await sha256Hex(token);
  const expiresAt = Date.now() + SESSION_DAYS * 86400000;
  await env.DB.prepare(
    "INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)"
  )
    .bind(tokenHash, userId, expiresAt, nowIso())
    .run();
  // The cookie covers normal browsing. The token is handed back so the client
  // can also send it as an Authorization header, which still works when the
  // app runs inside an embedded preview that blocks cookies.
  return { cookie: sessionCookie(request, token), token };
}

async function getAuth(request, env) {
  const token = bearerToken(request) || parseCookies(request).dare_session;
  if (!token) return null;
  const tokenHash = await sha256Hex(token);
  const row = await env.DB.prepare(
    "SELECT u.*, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? LIMIT 1"
  )
    .bind(tokenHash)
    .first();
  if (!row) return null;
  if (row.expires_at < Date.now()) {
    await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(tokenHash).run();
    return null;
  }
  return mapUser(row);
}

function requireUser(user) {
  if (!user) throw new HttpError(401, "Sign in to continue.");
  return user;
}

function requireAdmin(user) {
  requireUser(user);
  if (user.role !== "admin") throw new HttpError(403, "Admins only.");
  return user;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const normalizeEmail = (email) => String(email || "").trim().toLowerCase();

// Email codes. There is no mail provider wired up in this workspace, so
// non-production returns the code to the client (clearly labelled test mode).
// Production refuses rather than leaking codes.
function assertEmailDelivery(env) {
  if (!isDev(env)) {
    throw new HttpError(503, "Email delivery isn't configured on this deployment yet.");
  }
}

async function issueCode(env, email, purpose) {
  const code = randomCode();
  const expiresAt = Date.now() + 15 * 60000;
  await env.DB.batch([
    env.DB.prepare("DELETE FROM email_codes WHERE email = ? AND purpose = ?").bind(email, purpose),
    env.DB.prepare(
      "INSERT INTO email_codes (email, purpose, code, attempts, expires_at, created_at) VALUES (?, ?, ?, 0, ?, ?)"
    ).bind(email, purpose, code, expiresAt, nowIso()),
  ]);
  return code;
}

async function consumeCode(env, email, purpose, rawCode) {
  const code = String(rawCode || "").trim();
  if (!/^\d{6}$/.test(code)) throw new HttpError(400, "Enter the six-digit code.");
  const row = await env.DB.prepare(
    "SELECT * FROM email_codes WHERE email = ? AND purpose = ? ORDER BY id DESC LIMIT 1"
  )
    .bind(email, purpose)
    .first();
  if (!row) throw new HttpError(400, "That code has expired. Ask for a new one.");
  if (row.expires_at < Date.now()) {
    await env.DB.prepare("DELETE FROM email_codes WHERE id = ?").bind(row.id).run();
    throw new HttpError(400, "That code has expired. Ask for a new one.");
  }
  if (row.attempts >= 5) {
    await env.DB.prepare("DELETE FROM email_codes WHERE id = ?").bind(row.id).run();
    throw new HttpError(429, "Too many tries. Ask for a new code.");
  }
  if (row.code !== code) {
    await env.DB.prepare("UPDATE email_codes SET attempts = attempts + 1 WHERE id = ?")
      .bind(row.id)
      .run();
    throw new HttpError(400, "That code isn't right.");
  }
  await env.DB.prepare("DELETE FROM email_codes WHERE email = ? AND purpose = ?")
    .bind(email, purpose)
    .run();
  return true;
}

// ---------------------------------------------------------------------------
// players
// ---------------------------------------------------------------------------
function displayNameFor(user) {
  const full = (user.fullName || user.full_name || "").trim().slice(0, 32);
  if (full) return full;
  const local = String(user.email || "").split("@")[0].trim().slice(0, 32);
  return local || "Player";
}

async function ensurePlayerForUserId(env, userId, fallbackUser = null) {
  let p = await env.DB.prepare("SELECT * FROM players WHERE user_id = ? LIMIT 1")
    .bind(userId)
    .first();
  if (p) return mapPlayer(p);
  let user = fallbackUser;
  if (!user) {
    user = await env.DB.prepare("SELECT * FROM users WHERE id = ? LIMIT 1").bind(userId).first();
  }
  const name = user ? displayNameFor(user) : "Player";
  await env.DB.prepare(
    "INSERT OR IGNORE INTO players (id, user_id, display_name, created_at) VALUES (?, ?, ?, ?)"
  )
    .bind(crypto.randomUUID(), userId, name, nowIso())
    .run();
  p = await env.DB.prepare("SELECT * FROM players WHERE user_id = ? LIMIT 1")
    .bind(userId)
    .first();
  return mapPlayer(p);
}

const ensurePlayer = (env, user) => ensurePlayerForUserId(env, user.id, user);

// ---------------------------------------------------------------------------
// game logic
// ---------------------------------------------------------------------------
async function ensureDailyMission(env, user) {
  const day = G.dayKey(0);
  const player = await ensurePlayer(env, user);

  // Dares die at midnight.
  await env.DB.prepare(
    "UPDATE assignments SET status = 'expired' WHERE user_id = ? AND status = 'active' AND assigned_date <> ?"
  )
    .bind(user.id, day)
    .run();

  const existing = await env.DB.prepare(
    "SELECT * FROM assignments WHERE user_id = ? AND assigned_date = ? AND kind = 'daily' LIMIT 1"
  )
    .bind(user.id, day)
    .first();
  if (existing) {
    return { assignment: mapAssignment(existing), created: false, player };
  }

  const history = await env.DB.prepare(
    "SELECT dare_id FROM assignments WHERE user_id = ? AND kind = 'daily' ORDER BY assigned_date DESC, created_at DESC LIMIT 60"
  )
    .bind(user.id)
    .all();
  const historyIds = new Set(history.results.map((r) => r.dare_id).filter(Boolean));

  const plate = await env.DB.prepare(
    "SELECT dare_id FROM assignments WHERE user_id = ? AND assigned_date = ?"
  )
    .bind(user.id, day)
    .all();
  const plateIds = new Set(plate.results.map((r) => r.dare_id).filter(Boolean));

  const dares = (await env.DB.prepare("SELECT * FROM dares WHERE active = 1 LIMIT 400").all())
    .results;
  const nonEasy = dares.filter((d) => d.difficulty !== "Easy");
  const byDeal = (a, b) =>
    G.dealKey(day, user.id, a.id) - G.dealKey(day, user.id, b.id);

  const pool = nonEasy
    .filter((d) => !historyIds.has(d.id) && !plateIds.has(d.id))
    .sort(byDeal);
  let chosen = pool[0];
  if (!chosen) {
    const fresh = nonEasy.filter((d) => !plateIds.has(d.id)).sort(byDeal);
    chosen = fresh[0] || nonEasy.slice().sort(byDeal)[0];
  }
  if (!chosen) return { assignment: null, created: false, player };

  const id = crypto.randomUUID();
  const res = await env.DB.prepare(
    `INSERT OR IGNORE INTO assignments
      (id, user_id, dare_id, dare_title, category, difficulty, points, kind, status, assigned_date, photo_bonus, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'daily', 'active', ?, ?, ?)`
  )
    .bind(
      id,
      user.id,
      chosen.id,
      chosen.title,
      chosen.category,
      chosen.difficulty,
      chosen.points,
      day,
      G.photoBonus(chosen.points),
      nowIso()
    )
    .run();

  const row = await env.DB.prepare(
    "SELECT * FROM assignments WHERE user_id = ? AND assigned_date = ? AND kind = 'daily' LIMIT 1"
  )
    .bind(user.id, day)
    .first();
  return {
    assignment: row ? mapAssignment(row) : null,
    created: res.meta.changes > 0,
    player,
  };
}

// Picks `need` dares for today's hand. Never today's mission (`excludeIds`) and
// never a duplicate. Dares already dealt in the last 30 days are skipped unless
// that would leave the hand short. With `twoPerDifficulty`, the hand is two of
// every difficulty in Easy -> Extreme order; otherwise the slots left by
// dropped dares are refilled with the same difficulty first.
async function pickHandDares(env, user, day, { excludeIds, takenIds, need, twoPerDifficulty, prefer = [] }) {
  if (need <= 0) return [];
  const since = G.dayKey(-30);
  const recent = await env.DB.prepare(
    "SELECT dare_id FROM dare_seen WHERE user_id = ? AND day >= ? AND day < ?"
  )
    .bind(user.id, since, day)
    .all();
  const recentIds = new Set(recent.results.map((r) => r.dare_id));

  const active = (await env.DB.prepare("SELECT * FROM dares WHERE active = 1").all()).results;
  const eligible = active.filter((d) => !d.is_daily && G.DIFFICULTIES.includes(d.difficulty));
  const byDeal = (a, b) => G.dealKey(day, user.id, a.id) - G.dealKey(day, user.id, b.id);
  const allowed = (d) => !excludeIds.has(d.id) && !takenIds.has(d.id);

  const fresh = eligible.filter((d) => allowed(d) && !recentIds.has(d.id)).sort(byDeal);
  const pool = fresh.slice();
  if (pool.length < need) {
    // Pool ran dry: recent dares come back rather than leaving the hand short.
    const back = eligible.filter((d) => allowed(d) && recentIds.has(d.id)).sort(byDeal);
    pool.push(...back);
  }

  const selected = [];
  const picked = new Set(takenIds);
  const take = (d) => {
    selected.push(d);
    picked.add(d.id);
  };

  if (twoPerDifficulty) {
    for (const level of G.DIFFICULTIES) {
      let taken = 0;
      for (const d of pool) {
        if (taken === 2 || selected.length >= need) break;
        if (d.difficulty !== level || picked.has(d.id)) continue;
        take(d);
        taken += 1;
      }
    }
  } else {
    for (const level of prefer) {
      if (selected.length >= need) break;
      const d = pool.find((x) => x.difficulty === level && !picked.has(x.id));
      if (d) take(d);
    }
  }
  // Top up, never duplicating.
  for (const d of pool) {
    if (selected.length >= need) break;
    if (!picked.has(d.id)) take(d);
  }
  return selected;
}

async function dealDailyDares(env, user) {
  const day = G.dayKey(0);
  await ensurePlayer(env, user);
  const bankRow = await env.DB.prepare("SELECT COUNT(*) AS n FROM dares WHERE active = 1").first();
  const bankSize = bankRow ? bankRow.n : 0;

  // Today's mission. The hand never repeats it. (Accepted extras stay in the
  // hand they came from: they are shown there as accepted, not swapped out.)
  const mission = await env.DB.prepare(
    "SELECT dare_id FROM assignments WHERE user_id = ? AND assigned_date = ? AND kind = 'daily'"
  )
    .bind(user.id, day)
    .all();
  const missionIds = new Set(mission.results.map((r) => r.dare_id).filter(Boolean));

  const seenToday = await env.DB.prepare(
    "SELECT dare_id, difficulty FROM dare_seen WHERE user_id = ? AND day = ? ORDER BY created_at ASC, id ASC"
  )
    .bind(user.id, day)
    .all();
  const seenRows = seenToday.results;
  const seenIds = [...new Set(seenRows.map((r) => r.dare_id))].slice(0, 8);

  // A hand is fixed once dealt, unless one of its dares turned out to be today's
  // mission (dealt before the mission existed) or left the bank. Those slots
  // are re-dealt so the hand never repeats the mission.
  if (seenIds.length > 0) {
    const keptIds = seenIds.filter((id) => !missionIds.has(id));
    let rows = [];
    if (keptIds.length) {
      rows = (
        await env.DB.prepare(
          `SELECT * FROM dares WHERE id IN (${keptIds.map(() => "?").join(",")})`
        )
          .bind(...keptIds)
          .all()
      ).results;
    }
    const byId = new Map(rows.map((r) => [r.id, r]));
    const kept = keptIds.map((id) => byId.get(id)).filter(Boolean);
    if (kept.length === seenIds.length) {
      return { dares: kept.map(mapDare), bankSize, dealt: false };
    }

    const difficultyOf = new Map(seenRows.map((r) => [r.dare_id, r.difficulty]));
    const keptSet = new Set(kept.map((d) => d.id));
    const dropped = seenIds.filter((id) => !keptSet.has(id));
    const added = await pickHandDares(env, user, day, {
      excludeIds: missionIds,
      takenIds: new Set(keptSet),
      need: 8 - kept.length,
      twoPerDifficulty: false,
      prefer: dropped.map((id) => difficultyOf.get(id)).filter(Boolean),
    });
    const base = Date.now();
    const writes = [
      ...dropped.map((id) =>
        env.DB.prepare("DELETE FROM dare_seen WHERE user_id = ? AND day = ? AND dare_id = ?").bind(
          user.id,
          day,
          id
        )
      ),
      ...added.map((d, i) =>
        env.DB.prepare(
          "INSERT INTO dare_seen (id, user_id, dare_id, difficulty, day, created_at) VALUES (?, ?, ?, ?, ?, ?)"
        ).bind(crypto.randomUUID(), user.id, d.id, d.difficulty, day, new Date(base + 500 + i).toISOString())
      ),
    ];
    if (writes.length) await env.DB.batch(writes);
    return { dares: [...kept, ...added].map(mapDare), bankSize, dealt: false };
  }

  const selected = await pickHandDares(env, user, day, {
    excludeIds: missionIds,
    takenIds: new Set(),
    need: 8,
    twoPerDifficulty: true,
  });
  if (selected.length) {
    const base = Date.now();
    await env.DB.batch(
      selected.map((d, i) =>
        env.DB.prepare(
          "INSERT INTO dare_seen (id, user_id, dare_id, difficulty, day, created_at) VALUES (?, ?, ?, ?, ?, ?)"
        ).bind(
          crypto.randomUUID(),
          user.id,
          d.id,
          d.difficulty,
          day,
          new Date(base + i).toISOString()
        )
      )
    );
  }

  return { dares: selected.map(mapDare), bankSize, dealt: true };
}

async function acceptDare(env, user, dareId) {
  const day = G.dayKey(0);
  await ensurePlayer(env, user);
  const id = typeof dareId === "string" ? dareId.trim() : "";
  if (!id) throw new HttpError(400, "Pick a dare first.");
  const dare = await env.DB.prepare("SELECT * FROM dares WHERE id = ? LIMIT 1").bind(id).first();
  if (!dare || !dare.active) throw new HttpError(404, "That dare isn't in the bank right now.");

  const existing = await env.DB.prepare(
    "SELECT * FROM assignments WHERE user_id = ? AND assigned_date = ? AND dare_id = ? AND kind = 'extra' AND status = 'active' LIMIT 1"
  )
    .bind(user.id, day, id)
    .first();
  if (existing) return { assignment: mapAssignment(existing), created: false };

  const newId = crypto.randomUUID();
  const res = await env.DB.prepare(
    `INSERT OR IGNORE INTO assignments
      (id, user_id, dare_id, dare_title, category, difficulty, points, kind, status, assigned_date, photo_bonus, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'extra', 'active', ?, ?, ?)`
  )
    .bind(
      newId,
      user.id,
      dare.id,
      dare.title,
      dare.category,
      dare.difficulty,
      dare.points,
      day,
      G.photoBonus(dare.points),
      nowIso()
    )
    .run();

  const row = await env.DB.prepare(
    "SELECT * FROM assignments WHERE user_id = ? AND assigned_date = ? AND dare_id = ? AND kind = 'extra' AND status = 'active' LIMIT 1"
  )
    .bind(user.id, day, id)
    .first();
  return { assignment: mapAssignment(row), created: res.meta.changes > 0 };
}

async function skipDare(env, caller, body) {
  const id = typeof body.assignment_id === "string" ? body.assignment_id.trim() : "";
  if (!id) throw new HttpError(400, "Missing dare.");
  const a = await env.DB.prepare("SELECT * FROM assignments WHERE id = ? LIMIT 1").bind(id).first();
  if (!a) throw new HttpError(404, "Dare not found");
  if (a.user_id !== caller.id && caller.role !== "admin") throw new HttpError(403, "Not your dare");
  if (a.status !== "active") throw new HttpError(409, "This dare isn't active anymore.");
  const today = G.dayKey(0);
  if (a.assigned_date !== today) {
    await env.DB.prepare(
      "UPDATE assignments SET status = 'expired' WHERE id = ? AND status = 'active'"
    )
      .bind(a.id)
      .run();
    throw new HttpError(409, "This dare ended when the day changed");
  }
  await env.DB.prepare("UPDATE assignments SET status = 'skipped' WHERE id = ? AND status = 'active'")
    .bind(a.id)
    .run();
  return { ok: true, status: "skipped" };
}

async function completeDare(env, caller, body) {
  const assignmentId = typeof body.assignment_id === "string" ? body.assignment_id.trim() : "";
  if (!assignmentId) throw new HttpError(400, "Missing dare.");
  if (assignmentId.length > 120) throw new HttpError(400, "That dare id is too long.");

  let photoUrl = null;
  if (body.photo_url !== undefined && body.photo_url !== null && body.photo_url !== "") {
    if (typeof body.photo_url !== "string" || body.photo_url.length > 800) {
      throw new HttpError(400, "That photo link is too long.");
    }
    photoUrl = body.photo_url.trim();
    if (!photoUrl) photoUrl = null;
  }

  let caption = "";
  if (body.caption !== undefined && body.caption !== null) {
    if (typeof body.caption !== "string" || body.caption.length > 240) {
      throw new HttpError(400, "Keep the caption to 240 characters or fewer.");
    }
    caption = body.caption.trim();
  }

  let idem = null;
  if (body.idempotency_key !== undefined && body.idempotency_key !== null) {
    if (typeof body.idempotency_key !== "string" || body.idempotency_key.length > 80) {
      throw new HttpError(400, "That request key is too long.");
    }
    idem = body.idempotency_key.trim() || null;
  }

  const today = G.dayKey(0);
  await ensurePlayerForUserId(env, caller.id, caller);

  const a = await env.DB.prepare("SELECT * FROM assignments WHERE id = ? LIMIT 1")
    .bind(assignmentId)
    .first();
  if (!a) throw new HttpError(404, "Dare not found");
  if (a.user_id !== caller.id && caller.role !== "admin") {
    throw new HttpError(403, "Not your dare");
  }

  // Idempotency: a retried submit never pays twice.
  if (idem) {
    const prev = await env.DB.prepare(
      "SELECT * FROM assignments WHERE user_id = ? AND idempotency_key = ? AND status = 'completed' LIMIT 1"
    )
      .bind(a.user_id, idem)
      .first();
    if (prev) {
      const ownerPlayer = await ensurePlayerForUserId(env, prev.user_id);
      return {
        duplicate: true,
        earned: prev.points_earned,
        bonus: prev.photo_bonus,
        player: ownerPlayer,
      };
    }
  }

  if (a.status !== "active") throw new HttpError(409, "This dare isn't active anymore.");

  if (a.assigned_date !== today) {
    await env.DB.prepare(
      "UPDATE assignments SET status = 'expired' WHERE id = ? AND status = 'active'"
    )
      .bind(a.id)
      .run();
    throw new HttpError(409, "This dare ended when the day changed");
  }

  const hasPhoto = !!photoUrl;
  const bonus = G.photoBonus(a.points);
  const earned = a.points + (hasPhoto ? bonus : 0);
  const bonusBanked = hasPhoto ? bonus : 0;

  const upd = await env.DB.prepare(
    `UPDATE assignments
        SET status = 'completed', completed_date = ?, points_earned = ?, photo_bonus = ?,
            photo_url = ?, caption = ?, idempotency_key = ?
      WHERE id = ? AND status = 'active'`
  )
    .bind(
      nowIso(),
      earned,
      bonusBanked,
      hasPhoto ? photoUrl : null,
      caption || null,
      idem,
      a.id
    )
    .run();

  if (upd.meta.changes === 0) {
    // Lost a race with another submit. Treat it as a duplicate, not a double pay.
    const again = await env.DB.prepare("SELECT * FROM assignments WHERE id = ? LIMIT 1")
      .bind(a.id)
      .first();
    if (again && again.status === "completed") {
      const ownerPlayer = await ensurePlayerForUserId(env, again.user_id);
      return {
        duplicate: true,
        earned: again.points_earned,
        bonus: again.photo_bonus,
        player: ownerPlayer,
      };
    }
    throw new HttpError(409, "This dare isn't active anymore.");
  }

  // Streak + player totals (the assignment's owner is the one who earns it).
  const p = await ensurePlayerForUserId(env, a.user_id);
  const yesterday = G.dayKey(-1);
  let streak;
  if (p.lastCompletedDate === today) streak = Math.max(p.streak, 1);
  else if (p.lastCompletedDate === yesterday) streak = p.streak + 1;
  else streak = 1;
  const bestStreak = Math.max(p.bestStreak, streak);
  const xp = p.xp + earned;
  const level = G.levelForXp(xp);
  const completedCount = p.completedCount + 1;
  const photoCount = p.photoCount + (hasPhoto ? 1 : 0);

  await env.DB.prepare(
    `UPDATE players
        SET xp = ?, level = ?, streak = ?, best_streak = ?, completed_count = ?,
            photo_count = ?, last_completed_date = ?
      WHERE user_id = ?`
  )
    .bind(xp, level, streak, bestStreak, completedCount, photoCount, today, a.user_id)
    .run();

  const updatedPlayer = {
    ...p,
    xp,
    level,
    streak,
    bestStreak,
    completedCount,
    photoCount,
    lastCompletedDate: today,
  };

  // Public proof record.
  const completion = {
    id: crypto.randomUUID(),
    userId: a.user_id,
    userName: p.displayName,
    userAvatar: p.avatarUrl,
    dareTitle: a.dare_title,
    category: a.category,
    difficulty: a.difficulty,
    points: earned,
    photoUrl: hasPhoto ? photoUrl : null,
    caption: caption || null,
    createdAt: nowIso(),
  };
  await env.DB.prepare(
    `INSERT INTO completions
      (id, user_id, user_name, user_avatar, dare_title, category, difficulty, points, photo_url, caption, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      completion.id,
      completion.userId,
      completion.userName,
      completion.userAvatar,
      completion.dareTitle,
      completion.category,
      completion.difficulty,
      completion.points,
      completion.photoUrl,
      completion.caption,
      completion.createdAt
    )
    .run();

  return {
    duplicate: false,
    earned,
    bonus: bonusBanked,
    player: updatedPlayer,
    completion: mapCompletion(completion),
  };
}

// ---------------------------------------------------------------------------
// routes
// ---------------------------------------------------------------------------
async function handleRegister(request, env) {
  assertEmailDelivery(env);
  const body = await readJson(request);
  const email = normalizeEmail(body.email);
  const password = typeof body.password === "string" ? body.password : "";
  const fullName = typeof body.full_name === "string" ? body.full_name.trim().slice(0, 100) : "";
  if (!EMAIL_RE.test(email) || email.length > 254) throw new HttpError(400, "That email doesn't look right.");
  if (password.length < 8) throw new HttpError(400, "Use at least 8 characters for your password.");
  if (password.length > 200) throw new HttpError(400, "That password is too long.");

  const existing = await env.DB.prepare("SELECT * FROM users WHERE email = ? LIMIT 1").bind(email).first();
  if (existing && existing.email_verified) {
    throw new HttpError(409, "That email already has an account. Sign in instead.");
  }
  const passwordHash = await hashPassword(password);
  if (existing) {
    await env.DB.prepare(
      "UPDATE users SET password_hash = ?, full_name = ?, mfa_enabled = 0 WHERE id = ?"
    )
      .bind(passwordHash, fullName || existing.full_name || "", existing.id)
      .run();
  } else {
    await env.DB.prepare(
      "INSERT INTO users (id, email, password_hash, full_name, role, email_verified, mfa_enabled, created_at) VALUES (?, ?, ?, ?, 'user', 0, 0, ?)"
    )
      .bind(crypto.randomUUID(), email, passwordHash, fullName, nowIso())
      .run();
  }
  const code = await issueCode(env, email, "verify");
  return json({ needs_verification: true, email, dev_code: isDev(env) ? code : undefined });
}

async function handleVerify(request, env) {
  const body = await readJson(request);
  const email = normalizeEmail(body.email);
  await consumeCode(env, email, "verify", body.code);
  const user = await env.DB.prepare("SELECT * FROM users WHERE email = ? LIMIT 1").bind(email).first();
  if (!user) throw new HttpError(404, "That account is gone. Register again.");
  // First verified account owns the dare bank.
  const admins = await env.DB.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'admin'").first();
  if (!admins || admins.n === 0) {
    await env.DB.prepare("UPDATE users SET role = 'admin' WHERE id = ?").bind(user.id).run();
    user.role = "admin";
  }
  await env.DB.prepare("UPDATE users SET email_verified = 1 WHERE id = ?").bind(user.id).run();
  await ensurePlayer(env, user);
  const { cookie, token } = await createSession(env, request, user.id);
  const fresh = await env.DB.prepare("SELECT * FROM users WHERE id = ? LIMIT 1").bind(user.id).first();
  return json({ user: mapUser(fresh), token }, 200, { "set-cookie": cookie });
}

async function handleResend(request, env) {
  assertEmailDelivery(env);
  const body = await readJson(request);
  const email = normalizeEmail(body.email);
  const purpose = ["reset", "mfa"].includes(body.purpose) ? body.purpose : "verify";
  const user = await env.DB.prepare("SELECT * FROM users WHERE email = ? LIMIT 1").bind(email).first();
  if (!user) return json({ sent: true });
  if (purpose === "verify" && user.email_verified) {
    throw new HttpError(400, "That email is already verified. Sign in instead.");
  }
  if (purpose === "mfa" && !user.mfa_enabled) {
    throw new HttpError(400, "Two-step sign-in isn't turned on for this account.");
  }
  const code = await issueCode(env, email, purpose);
  return json({ sent: true, dev_code: isDev(env) ? code : undefined });
}

async function handleLogin(request, env) {
  const body = await readJson(request);
  const email = normalizeEmail(body.email);
  const password = typeof body.password === "string" ? body.password : "";
  const user = await env.DB.prepare("SELECT * FROM users WHERE email = ? LIMIT 1").bind(email).first();
  // Same message either way so the form doesn't leak which emails exist.
  const bad = new HttpError(401, "That email and password don't match.");
  if (!user) {
    await hashPassword(password || "x");
    throw bad;
  }
  const ok = await verifyPassword(password, user.password_hash);
  if (!ok) throw bad;
  if (!user.email_verified) {
    assertEmailDelivery(env);
    const code = await issueCode(env, email, "verify");
    return json(
      { needs_verification: true, email, dev_code: isDev(env) ? code : undefined },
      200
    );
  }
  if (user.mfa_enabled) {
    assertEmailDelivery(env);
    const code = await issueCode(env, email, "mfa");
    return json({ mfa: true, email, dev_code: isDev(env) ? code : undefined });
  }
  await ensurePlayer(env, user);
  const { cookie, token } = await createSession(env, request, user.id);
  return json({ user: mapUser(user), token }, 200, { "set-cookie": cookie });
}

async function handleMfaVerify(request, env) {
  const body = await readJson(request);
  const email = normalizeEmail(body.email);
  await consumeCode(env, email, "mfa", body.code);
  const user = await env.DB.prepare("SELECT * FROM users WHERE email = ? LIMIT 1").bind(email).first();
  if (!user) throw new HttpError(404, "That account is gone.");
  await ensurePlayer(env, user);
  const { cookie, token } = await createSession(env, request, user.id);
  return json({ user: mapUser(user), token }, 200, { "set-cookie": cookie });
}

async function handleForgot(request, env) {
  assertEmailDelivery(env);
  const body = await readJson(request);
  const email = normalizeEmail(body.email);
  if (!EMAIL_RE.test(email)) throw new HttpError(400, "That email doesn't look right.");
  const user = await env.DB.prepare("SELECT id FROM users WHERE email = ? LIMIT 1").bind(email).first();
  if (!user) return json({ sent: true });
  const code = await issueCode(env, email, "reset");
  return json({ sent: true, dev_code: isDev(env) ? code : undefined });
}

async function handleReset(request, env) {
  const body = await readJson(request);
  const email = normalizeEmail(body.email);
  const password = typeof body.password === "string" ? body.password : "";
  if (password.length < 8) throw new HttpError(400, "Use at least 8 characters for your password.");
  if (password.length > 200) throw new HttpError(400, "That password is too long.");
  await consumeCode(env, email, "reset", body.token ?? body.code);
  const user = await env.DB.prepare("SELECT * FROM users WHERE email = ? LIMIT 1").bind(email).first();
  if (!user) throw new HttpError(404, "That account is gone.");
  const passwordHash = await hashPassword(password);
  await env.DB.batch([
    env.DB.prepare("UPDATE users SET password_hash = ? WHERE id = ?").bind(passwordHash, user.id),
    env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(user.id),
  ]);
  return json({ ok: true });
}

async function handleTodayBundle(env, user) {
  // Used by fetchToday's second step.
  const day = G.dayKey(0);
  const rows = await env.DB.prepare(
    "SELECT * FROM assignments WHERE user_id = ? AND assigned_date = ? AND status = 'active' ORDER BY CASE kind WHEN 'daily' THEN 0 ELSE 1 END, created_at ASC"
  )
    .bind(user.id, day)
    .all();
  return { assignments: rows.results.map(mapAssignment) };
}

async function handleBank(env) {
  const rows = await env.DB.prepare(
    "SELECT * FROM dares WHERE active = 1 ORDER BY points ASC, title ASC"
  ).all();
  return { dares: rows.results.map(mapDare) };
}

async function handleFeed(env, user) {
  const rows = await env.DB.prepare(
    "SELECT * FROM completions ORDER BY created_at DESC, id DESC LIMIT 40"
  ).all();
  const items = rows.results;
  let likeRows = [];
  if (items.length) {
    const ids = items.map((c) => c.id);
    likeRows = (
      await env.DB.prepare(
        `SELECT completion_id, user_id FROM likes WHERE completion_id IN (${ids
          .map(() => "?")
          .join(",")})`
      )
        .bind(...ids)
        .all()
    ).results;
  }
  const counts = new Map();
  const mine = new Set();
  for (const l of likeRows) {
    counts.set(l.completion_id, (counts.get(l.completion_id) || 0) + 1);
    if (l.user_id === user.id) mine.add(l.completion_id);
  }
  return {
    items: items.map((c) => ({
      ...mapCompletion(c),
      likeCount: counts.get(c.id) || 0,
      liked: mine.has(c.id),
    })),
    userId: user.id,
  };
}

async function handleToggleLike(env, user, body) {
  const completionId = typeof body.completion_id === "string" ? body.completion_id.trim() : "";
  if (!completionId) throw new HttpError(400, "Missing proof.");
  const comp = await env.DB.prepare("SELECT id FROM completions WHERE id = ? LIMIT 1")
    .bind(completionId)
    .first();
  if (!comp) throw new HttpError(404, "That proof is gone.");
  const existing = await env.DB.prepare(
    "SELECT id FROM likes WHERE completion_id = ? AND user_id = ? LIMIT 1"
  )
    .bind(completionId, user.id)
    .first();
  let liked;
  if (existing) {
    await env.DB.prepare("DELETE FROM likes WHERE id = ?").bind(existing.id).run();
    liked = false;
  } else {
    await env.DB.prepare(
      "INSERT OR IGNORE INTO likes (id, completion_id, user_id, created_at) VALUES (?, ?, ?, ?)"
    )
      .bind(crypto.randomUUID(), completionId, user.id, nowIso())
      .run();
    liked = true;
  }
  const count = await env.DB.prepare("SELECT COUNT(*) AS n FROM likes WHERE completion_id = ?")
    .bind(completionId)
    .first();
  return { liked, count: count ? count.n : 0 };
}

async function handleRanks(env, user) {
  const rows = await env.DB.prepare(
    "SELECT * FROM players ORDER BY xp DESC, completed_count DESC, created_at ASC LIMIT 50"
  ).all();
  const players = rows.results.map(mapPlayer);
  let myRank = null;
  const idx = players.findIndex((p) => p.userId === user.id);
  if (idx !== -1) {
    myRank = idx + 1;
  } else {
    const mine = await env.DB.prepare("SELECT xp FROM players WHERE user_id = ? LIMIT 1")
      .bind(user.id)
      .first();
    if (mine) {
      const ahead = await env.DB.prepare("SELECT COUNT(*) AS n FROM players WHERE xp > ?")
        .bind(mine.xp)
        .first();
      myRank = (ahead ? ahead.n : 0) + 1;
    }
  }
  return { players, myRank };
}

async function handleAdminList(env, url) {
  const q = (url.searchParams.get("q") || "").trim().toLowerCase().slice(0, 80);
  const difficulty = url.searchParams.get("difficulty") || "";
  const where = [];
  const binds = [];
  if (q) {
    where.push("lower(title) LIKE ? ESCAPE '\\'");
    binds.push(`%${q.replace(/[\\%_]/g, (m) => "\\" + m)}%`);
  }
  if (G.DIFFICULTIES.includes(difficulty)) {
    where.push("difficulty = ?");
    binds.push(difficulty);
  }
  const sql = `SELECT * FROM dares ${where.length ? "WHERE " + where.join(" AND ") : ""}
    ORDER BY created_at DESC, rowid DESC LIMIT 101`;
  const rows = await env.DB.prepare(sql)
    .bind(...binds)
    .all();
  const truncated = rows.results.length > 100;
  const counts = await env.DB.prepare(
    "SELECT COUNT(*) AS total, COALESCE(SUM(active), 0) AS live FROM dares"
  ).first();
  return {
    dares: rows.results.slice(0, 100).map(mapDare),
    total: counts ? counts.total : 0,
    live: counts ? counts.live : 0,
    truncated,
  };
}

function validateDareFields(body, { partial = false } = {}) {
  const out = {};
  if (!partial || body.title !== undefined) {
    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (!title) throw new HttpError(400, "Give the dare a title.");
    if (title.length > 140) throw new HttpError(400, "Keep the title to 140 characters or fewer.");
    out.title = title;
  }
  if (!partial || body.category !== undefined) {
    if (!G.CATEGORIES.includes(body.category)) throw new HttpError(400, "Pick a category.");
    out.category = body.category;
  }
  if (!partial || body.difficulty !== undefined) {
    if (!G.DIFFICULTIES.includes(body.difficulty)) throw new HttpError(400, "Pick a difficulty.");
    out.difficulty = body.difficulty;
  }
  if (!partial || body.points !== undefined) {
    const points = Number(body.points);
    if (!Number.isFinite(points) || !Number.isInteger(points) || points < 0 || points > 999) {
      throw new HttpError(400, "Points need to be a whole number from 0 to 999.");
    }
    out.points = points;
  }
  return out;
}

async function handleAdminCreate(env, body) {
  const f = validateDareFields(body);
  const id = crypto.randomUUID();
  await env.DB.prepare(
    "INSERT INTO dares (id, title, category, difficulty, points, is_daily, active, created_at) VALUES (?, ?, ?, ?, ?, 0, 1, ?)"
  )
    .bind(id, f.title, f.category, f.difficulty, f.points, nowIso())
    .run();
  const row = await env.DB.prepare("SELECT * FROM dares WHERE id = ? LIMIT 1").bind(id).first();
  return { dare: mapDare(row) };
}

async function handleAdminUpdate(env, id, body) {
  const f = validateDareFields(body, { partial: true });
  const sets = [];
  const binds = [];
  for (const [k, v] of Object.entries(f)) {
    sets.push(`${k} = ?`);
    binds.push(v);
  }
  if (body.active !== undefined) {
    sets.push("active = ?");
    binds.push(body.active ? 1 : 0);
  }
  if (!sets.length) throw new HttpError(400, "Nothing to change.");
  binds.push(id);
  const res = await env.DB.prepare(`UPDATE dares SET ${sets.join(", ")} WHERE id = ?`)
    .bind(...binds)
    .run();
  if (res.meta.changes === 0) throw new HttpError(404, "That dare is gone.");
  const row = await env.DB.prepare("SELECT * FROM dares WHERE id = ? LIMIT 1").bind(id).first();
  return { dare: mapDare(row) };
}

async function handleAdminDelete(env, id) {
  const res = await env.DB.prepare("DELETE FROM dares WHERE id = ?").bind(id).run();
  if (res.meta.changes === 0) throw new HttpError(404, "That dare is gone.");
  return { ok: true };
}

async function handleUpload(request, env, user) {
  const type = (request.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];
  if (!allowed.includes(type)) {
    throw new HttpError(415, "That file isn't a photo. Use JPG, PNG, WebP, GIF, or AVIF.");
  }
  const buf = await request.arrayBuffer();
  if (buf.byteLength === 0) throw new HttpError(400, "That file is empty.");
  if (buf.byteLength > 5 * 1024 * 1024) throw new HttpError(413, "That photo is over 5 MB.");
  const id = crypto.randomUUID();
  await env.DB.prepare(
    "INSERT INTO files (id, user_id, mime, size, data, created_at) VALUES (?, ?, ?, ?, ?, ?)"
  )
    .bind(id, user.id, type, buf.byteLength, buf, nowIso())
    .run();
  const origin = new URL(request.url).origin;
  return { url: `${origin}/api/files/${id}` };
}

async function handleFile(env, id) {
  const row = await env.DB.prepare("SELECT mime, data FROM files WHERE id = ? LIMIT 1")
    .bind(id)
    .first();
  if (!row) return new Response("Not found", { status: 404 });
  let body = row.data;
  // D1 may hand BLOBs back as number arrays.
  if (Array.isArray(body)) body = new Uint8Array(body);
  return new Response(body, {
    status: 200,
    headers: {
      "content-type": row.mime,
      "cache-control": "public, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; sandbox",
    },
  });
}

// ---------------------------------------------------------------------------
// fetch entry
// ---------------------------------------------------------------------------
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;
    const method = request.method.toUpperCase();

    // Everything that isn't the API is the single-page app. In production the
    // assets binding answers these first; this covers hosts that hand the whole
    // site to the Worker.
    if (!pathname.startsWith("/api/")) {
      if (env.ASSETS && typeof env.ASSETS.fetch === "function") {
        return env.ASSETS.fetch(request);
      }
      return new Response("Not found", { status: 404 });
    }

    // Uploads are raw bodies, so read them before any JSON parsing happens.
    if (pathname === "/api/upload" && method === "POST") {
      try {
        await ensureDb(env);
        const user = requireUser(await getAuth(request, env));
        return json(await handleUpload(request, env, user));
      } catch (err) {
        return errorResponse(err, env);
      }
    }

    try {
      await ensureDb(env);

      // ----- public auth routes -----
      if (pathname === "/api/auth/register" && method === "POST") return await handleRegister(request, env);
      if (pathname === "/api/auth/verify" && method === "POST") return await handleVerify(request, env);
      if (pathname === "/api/auth/resend" && method === "POST") return await handleResend(request, env);
      if (pathname === "/api/auth/login" && method === "POST") return await handleLogin(request, env);
      if (pathname === "/api/auth/mfa/verify" && method === "POST") return await handleMfaVerify(request, env);
      if (pathname === "/api/auth/forgot" && method === "POST") return await handleForgot(request, env);
      if (pathname === "/api/auth/reset" && method === "POST") return await handleReset(request, env);
      if (pathname === "/api/auth/logout" && method === "POST") {
        const token = bearerToken(request) || parseCookies(request).dare_session;
        if (token) {
          const tokenHash = await sha256Hex(token);
          await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(tokenHash).run();
        }
        return json({ ok: true }, 200, { "set-cookie": sessionCookie(request, "", 0) });
      }

      const fileMatch = pathname.match(/^\/api\/files\/([A-Za-z0-9-]+)$/);
      if (fileMatch && method === "GET") return await handleFile(env, fileMatch[1]);

      const user = await getAuth(request, env);
      if (pathname === "/api/auth/me" && method === "GET") {
        if (!user) return json({ user: null, player: null });
        const player = await ensurePlayer(env, user);
        return json({ user, player });
      }

      // ----- everything else requires a signed-in caller -----
      if (!pathname.startsWith("/api/")) return json({ error: "Not found" }, 404);

      if (pathname === "/api/ensure-daily" && method === "POST") {
        requireUser(user);
        return json(await ensureDailyMission(env, user));
      }
      if (pathname === "/api/deal-daily" && method === "POST") {
        requireUser(user);
        return json(await dealDailyDares(env, user));
      }
      if (pathname === "/api/assignments/today" && method === "GET") {
        requireUser(user);
        return json(await handleTodayBundle(env, user));
      }
      if (pathname === "/api/assignments/completed" && method === "GET") {
        requireUser(user);
        const rows = await env.DB.prepare(
          "SELECT * FROM assignments WHERE user_id = ? AND status = 'completed' ORDER BY completed_date DESC LIMIT 25"
        )
          .bind(user.id)
          .all();
        return json({ assignments: rows.results.map(mapAssignment) });
      }
      if (pathname === "/api/assignments/accept" && method === "POST") {
        requireUser(user);
        const body = await readJson(request);
        return json(await acceptDare(env, user, body.dare_id));
      }
      if (pathname === "/api/assignments/skip" && method === "POST") {
        requireUser(user);
        const body = await readJson(request);
        return json(await skipDare(env, user, body));
      }
      if (pathname === "/api/complete" && method === "POST") {
        requireUser(user);
        const body = await readJson(request);
        return json(await completeDare(env, user, body));
      }
      if (pathname === "/api/dares" && method === "GET") {
        requireUser(user);
        return json(await handleBank(env));
      }
      if (pathname === "/api/feed" && method === "GET") {
        requireUser(user);
        return json(await handleFeed(env, user));
      }
      if (pathname === "/api/likes/toggle" && method === "POST") {
        requireUser(user);
        const body = await readJson(request);
        return json(await handleToggleLike(env, user, body));
      }
      if (pathname === "/api/ranks" && method === "GET") {
        requireUser(user);
        return json(await handleRanks(env, user));
      }
      if (pathname === "/api/player/name" && method === "POST") {
        requireUser(user);
        const body = await readJson(request);
        const name = typeof body.display_name === "string" ? body.display_name.trim() : "";
        if (!name) throw new HttpError(400, "A name can't be empty.");
        if (name.length > 32) throw new HttpError(400, "Keep the name to 32 characters or fewer.");
        await ensurePlayer(env, user);
        await env.DB.prepare("UPDATE players SET display_name = ? WHERE user_id = ?")
          .bind(name, user.id)
          .run();
        const p = await env.DB.prepare("SELECT * FROM players WHERE user_id = ? LIMIT 1")
          .bind(user.id)
          .first();
        return json({ player: mapPlayer(p) });
      }
      if (pathname === "/api/auth/mfa/toggle" && method === "POST") {
        requireUser(user);
        const body = await readJson(request);
        const enabled = body.enabled ? 1 : 0;
        await env.DB.prepare("UPDATE users SET mfa_enabled = ? WHERE id = ?")
          .bind(enabled, user.id)
          .run();
        return json({ mfaEnabled: !!enabled });
      }

      // ----- admin -----
      if (pathname === "/api/admin/dares" && method === "GET") {
        requireAdmin(user);
        return json(await handleAdminList(env, url));
      }
      if (pathname === "/api/admin/dares" && method === "POST") {
        requireAdmin(user);
        return json(await handleAdminCreate(env, await readJson(request)), 201);
      }
      const adminDareMatch = pathname.match(/^\/api\/admin\/dares\/([A-Za-z0-9-]+)$/);
      if (adminDareMatch && method === "PATCH") {
        requireAdmin(user);
        return json(await handleAdminUpdate(env, adminDareMatch[1], await readJson(request)));
      }
      if (adminDareMatch && method === "DELETE") {
        requireAdmin(user);
        return json(await handleAdminDelete(env, adminDareMatch[1]));
      }

      return json({ error: "Not found" }, 404);
    } catch (err) {
      return errorResponse(err, env);
    }
  },
};

function errorResponse(err, env) {
  if (err instanceof HttpError) return json({ error: err.message }, err.status);
  console.error("Unhandled error", err);
  // Outside production the real message is attached so setup problems are
  // diagnosable; production keeps it generic.
  const detail = env && isDev(env) && err && err.message ? ` (${err.message})` : "";
  return json({ error: `Something went wrong on our side.${detail}` }, 500);
}
