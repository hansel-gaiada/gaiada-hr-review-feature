// One-command local bring-up: `npm run setup`.
//
// Idempotent. Safe to re-run. Does four things, each skippable if already done:
//   1. Create .env from .env.example (generating real secrets) if missing.
//   2. Best-effort create the Postgres role + database named in DATABASE_URL,
//      using a superuser connection (ADMIN_DATABASE_URL, or a local `postgres`
//      superuser). Skipped silently if unreachable — e.g. when the DB already
//      exists (Docker) or is remote/managed.
//   3. prisma generate + migrate deploy.
//   4. Seed the demo data.
//
// It never drops data. For a clean reset use `npm run db:reset`.

import { readFileSync, writeFileSync, existsSync, copyFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import pg from "pg";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const log = (m) => console.log(`\x1b[36m[setup]\x1b[0m ${m}`);
const warn = (m) => console.log(`\x1b[33m[setup]\x1b[0m ${m}`);

function run(cmd) {
  log(`$ ${cmd}`);
  execSync(cmd, { cwd: root, stdio: "inherit" });
}

// ---- 1. .env ----
function ensureEnv() {
  const envPath = path.join(root, ".env");
  if (existsSync(envPath)) {
    log(".env already exists — leaving it as is.");
    return;
  }
  const examplePath = path.join(root, ".env.example");
  if (!existsSync(examplePath)) throw new Error(".env.example is missing — cannot scaffold .env.");
  copyFileSync(examplePath, envPath);
  let env = readFileSync(envPath, "utf8");
  env = env.replace(/AUTH_SECRET=.*/, `AUTH_SECRET="${randomBytes(32).toString("base64")}"`);
  env = env.replace(/SETTINGS_ENCRYPTION_KEY=.*/, `SETTINGS_ENCRYPTION_KEY="${randomBytes(24).toString("hex")}"`);
  writeFileSync(envPath, env);
  log("Created .env from .env.example with freshly generated secrets.");
}

// Load DATABASE_URL from .env without extra deps.
function readDatabaseUrl() {
  const env = readFileSync(path.join(root, ".env"), "utf8");
  const m = env.match(/^DATABASE_URL=["']?([^"'\r\n]+)["']?/m);
  if (!m) throw new Error("DATABASE_URL not found in .env");
  return m[1];
}

// ---- 2. DB role + database (best effort) ----
async function ensureDatabase(databaseUrl) {
  let target;
  try {
    target = new URL(databaseUrl);
  } catch {
    warn("Could not parse DATABASE_URL — skipping auto-provision.");
    return;
  }
  const dbName = decodeURIComponent(target.pathname.replace(/^\//, "").split("?")[0]);
  const role = decodeURIComponent(target.username);
  const password = decodeURIComponent(target.password || "");
  const host = target.hostname;
  const port = target.port || "5432";

  // If the app URL already connects, nothing to do.
  if (await canConnect(databaseUrl)) {
    log(`Database "${dbName}" reachable as "${role}" — no provisioning needed.`);
    return;
  }

  // Try a superuser connection to create the role + database.
  const adminUrl =
    process.env.ADMIN_DATABASE_URL ||
    `postgresql://postgres@${host}:${port}/postgres`;
  const admin = new pg.Client({ connectionString: adminUrl });
  try {
    await admin.connect();
  } catch (e) {
    warn(`App DB not reachable and no superuser connection available (${e.code || e.message}).`);
    warn("Provision the database yourself, then re-run. Either:");
    warn("  • Docker:  docker compose up -d");
    warn(`  • Existing Postgres, once:`);
    warn(`      CREATE ROLE ${role} LOGIN PASSWORD '${password}' CREATEDB;`);
    warn(`      CREATE DATABASE ${dbName} OWNER ${role};`);
    return;
  }
  try {
    const roleExists = (await admin.query("SELECT 1 FROM pg_roles WHERE rolname=$1", [role])).rowCount > 0;
    if (!roleExists) {
      await admin.query(`CREATE ROLE "${role}" LOGIN PASSWORD '${password.replace(/'/g, "''")}' CREATEDB`);
      log(`Created role "${role}".`);
    }
    const dbExists = (await admin.query("SELECT 1 FROM pg_database WHERE datname=$1", [dbName])).rowCount > 0;
    if (!dbExists) {
      await admin.query(`CREATE DATABASE "${dbName}" OWNER "${role}"`);
      log(`Created database "${dbName}" owned by "${role}".`);
    }
    // CREATEDB lets Prisma Migrate build its shadow database.
    await admin.query(`ALTER ROLE "${role}" CREATEDB`);
  } finally {
    await admin.end();
  }
}

async function canConnect(url) {
  const c = new pg.Client({ connectionString: url });
  try {
    await c.connect();
    await c.end();
    return true;
  } catch {
    try { await c.end(); } catch { /* ignore */ }
    return false;
  }
}

// ---- 3 + 4. Prisma ----
function migrateAndSeed() {
  run("npx prisma generate");
  run("npx prisma migrate deploy");
  run("npx prisma db seed");
}

async function main() {
  log("Setting up the Gaiada HR pilot locally…");
  ensureEnv();
  const dbUrl = readDatabaseUrl();
  await ensureDatabase(dbUrl);
  if (!(await canConnect(dbUrl))) {
    warn("Database still not reachable — fix the connection above, then re-run `npm run setup`.");
    process.exit(1);
  }
  migrateAndSeed();
  log("Done. Start the app with:  npm run dev");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
