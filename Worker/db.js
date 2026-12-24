import dares from "./dares.json";

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    full_name TEXT,
    role TEXT NOT NULL DEFAULT 'user',
    email_verified INTEGER NOT NULL DEFAULT 0,
    mfa_enabled INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS email_codes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL,
    purpose TEXT NOT NULL,
    code TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    expires_at INTEGER NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_codes_email ON email_codes(email, purpose)`,
  `CREATE TABLE IF NOT EXISTS players (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL UNIQUE,
    display_name TEXT,
    avatar_url TEXT,
    xp INTEGER NOT NULL DEFAULT 0,
    level INTEGER NOT NULL DEFAULT 1,
    streak INTEGER NOT NULL DEFAULT 0,
    best_streak INTEGER NOT NULL DEFAULT 0,
    completed_count INTEGER NOT NULL DEFAULT 0,
    photo_count INTEGER NOT NULL DEFAULT 0,
    last_completed_date TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS dares (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    difficulty TEXT NOT NULL,
    points INTEGER NOT NULL,
    is_daily INTEGER NOT NULL DEFAULT 0,
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS assignments (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    dare_id TEXT,
    dare_title TEXT NOT NULL,
    category TEXT,
    difficulty TEXT NOT NULL,
    points INTEGER NOT NULL,
    kind TEXT NOT NULL DEFAULT 'extra',
    status TEXT NOT NULL DEFAULT 'active',
    assigned_date TEXT NOT NULL,
    completed_date TEXT,
    points_earned INTEGER NOT NULL DEFAULT 0,
    photo_bonus INTEGER NOT NULL DEFAULT 0,
    photo_url TEXT,
    caption TEXT,
    idempotency_key TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_assign_user ON assignments(user_id, assigned_date, status)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS uniq_daily_mission ON assignments(user_id, assigned_date) WHERE kind = 'daily'`,
  `CREATE UNIQUE INDEX IF NOT EXISTS uniq_active_extra ON assignments(user_id, assigned_date, dare_id) WHERE kind = 'extra' AND status = 'active'`,
  `CREATE UNIQUE INDEX IF NOT EXISTS uniq_idem ON assignments(user_id, idempotency_key) WHERE idempotency_key IS NOT NULL`,
  `CREATE TABLE IF NOT EXISTS completions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    user_name TEXT,
    user_avatar TEXT,
    dare_title TEXT NOT NULL,
    category TEXT,
    difficulty TEXT NOT NULL,
    points INTEGER NOT NULL,
    photo_url TEXT,
    caption TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_completions_created ON completions(created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS likes (
    id TEXT PRIMARY KEY,
    completion_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE(completion_id, user_id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_likes_completion ON likes(completion_id)`,
  `CREATE TABLE IF NOT EXISTS dare_seen (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    dare_id TEXT NOT NULL,
    difficulty TEXT,
    day TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_seen_user_day ON dare_seen(user_id, day)`,
  `CREATE TABLE IF NOT EXISTS files (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    mime TEXT NOT NULL,
    size INTEGER NOT NULL,
    data BLOB NOT NULL,
    created_at TEXT NOT NULL
  )`,
];

// Bump when worker/dares.json changes. The bank is re-seeded whenever the
// version stored in dare_meta doesn't match, so a stale or half-written bank
// can't survive. The version row is written last, so if a re-seed is cut off it
// is simply retried on the next request. Once the version matches, the table is
// left alone and admin edits stick.
//
// A Worker invocation may only make a small number of database calls, and the
// old one-statement-per-dare seed ran out partway through, leaving only the
// first (Easy) dares in the bank. So the slow path is a single exec() script:
// schema, clear, four bulk INSERTs and the version row, one round trip. The
// prepared-statement fallback is only for bindings without exec().
const SEED_VERSION = "bank-256.1";
const SEED_ROWS_PER_STATEMENT = 64;

async function readSeedVersion(env) {
  try {
    const row = await env.DB.prepare("SELECT v FROM dare_meta WHERE k = 'seed_version'").first();
    return row ? row.v : "";
  } catch {
    return ""; // table missing: first boot or an old database
  }
}

const sqlText = (v) => `'${String(v).replace(/'/g, "''")}'`;

function seedScript() {
  const now = Date.now();
  const cols = "(id, title, category, difficulty, points, is_daily, active, created_at)";
  const rows = dares.map(
    (d, i) =>
      `(${sqlText(crypto.randomUUID())}, ${sqlText(d[0])}, ${sqlText(d[1])}, ${sqlText(
        d[2]
      )}, ${Number(d[3]) || 0}, ${d[4] ? 1 : 0}, 1, ${sqlText(new Date(now + i).toISOString())})`
  );
  const inserts = [];
  for (let i = 0; i < rows.length; i += SEED_ROWS_PER_STATEMENT) {
    inserts.push(`INSERT INTO dares ${cols} VALUES ${rows.slice(i, i + SEED_ROWS_PER_STATEMENT).join(", ")};`);
  }
  return [
    ...SCHEMA.map((s) => `${s};`),
    "CREATE TABLE IF NOT EXISTS dare_meta (k TEXT PRIMARY KEY, v TEXT);",
    "DELETE FROM dare_seen;",
    "DELETE FROM dares;",
    ...inserts,
    `INSERT OR REPLACE INTO dare_meta (k, v) VALUES ('seed_version', ${sqlText(SEED_VERSION)});`,
  ].join("\n");
}

async function seedWithStatements(env) {
  for (const stmt of SCHEMA) {
    await env.DB.prepare(stmt).run();
  }
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS dare_meta (k TEXT PRIMARY KEY, v TEXT)").run();
  await env.DB.prepare("DELETE FROM dare_seen").run();
  await env.DB.prepare("DELETE FROM dares").run();
  // 14 rows x 7 bound values stays under D1's 100-parameter statement limit.
  for (let i = 0; i < dares.length; i += 14) {
    const chunk = dares.slice(i, i + 14);
    const values = chunk.map(() => "(?, ?, ?, ?, ?, ?, 1, ?)").join(", ");
    const params = [];
    chunk.forEach((d, j) => {
      params.push(
        crypto.randomUUID(),
        d[0],
        d[1],
        d[2],
        d[3],
        d[4] ? 1 : 0,
        new Date(Date.now() + i + j).toISOString()
      );
    });
    await env.DB.prepare(
      `INSERT INTO dares (id, title, category, difficulty, points, is_daily, active, created_at) VALUES ${values}`
    )
      .bind(...params)
      .run();
  }
  await env.DB.prepare("INSERT OR REPLACE INTO dare_meta (k, v) VALUES ('seed_version', ?)")
    .bind(SEED_VERSION)
    .run();
}

async function init(env) {
  if ((await readSeedVersion(env)) === SEED_VERSION) return;
  if (typeof env.DB.exec === "function") {
    await env.DB.exec(seedScript());
    return;
  }
  await seedWithStatements(env);
}

let readyPromise = null;
export function ensureDb(env) {
  if (!readyPromise) {
    readyPromise = init(env).catch((err) => {
      readyPromise = null;
      throw err;
    });
  }
  return readyPromise;
}
