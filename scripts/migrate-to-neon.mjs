#!/usr/bin/env node
/**
 * 把 data/users.json 导入 Neon（Postgres）。
 *
 * 用法:
 *   DATABASE_URL='postgresql://...' node scripts/migrate-to-neon.mjs
 *   # 或本地有 .env.local 时:
 *   node scripts/migrate-to-neon.mjs
 */

import { readFile } from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { config } from "dotenv";
import { neon } from "@neondatabase/serverless";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
config({ path: path.join(root, ".env.local") });
config({ path: path.join(root, ".env") });

const url = process.env.DATABASE_URL?.trim();
if (!url) {
  console.error("缺少 DATABASE_URL（可写在 .env.local 或命令行传入）");
  process.exit(1);
}

const usersFile = path.join(root, "data", "users.json");
const raw = await readFile(usersFile, "utf8");
const parsed = JSON.parse(raw);
const users = Array.isArray(parsed.users) ? parsed.users : [];

if (users.length === 0) {
  console.log("users.json 里没有用户，跳过");
  process.exit(0);
}

const sql = neon(url);

await sql`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    remaining JSONB NOT NULL DEFAULT '[]'::jsonb,
    history JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )
`;
await sql`
  CREATE UNIQUE INDEX IF NOT EXISTS users_username_lower_idx
  ON users (lower(username))
`;

let inserted = 0;
let skipped = 0;

for (const user of users) {
  if (!user?.id || !user?.username) {
    skipped += 1;
    continue;
  }
  try {
    await sql`
      INSERT INTO users (
        id, username, password_hash, password_salt, remaining, history, created_at
      ) VALUES (
        ${user.id},
        ${user.username},
        ${user.passwordHash},
        ${user.passwordSalt},
        ${JSON.stringify(user.remaining || [])}::jsonb,
        ${JSON.stringify(user.history || [])}::jsonb,
        ${(user.createdAt || new Date().toISOString())}::timestamptz
      )
      ON CONFLICT (id) DO UPDATE SET
        username = EXCLUDED.username,
        password_hash = EXCLUDED.password_hash,
        password_salt = EXCLUDED.password_salt,
        remaining = EXCLUDED.remaining,
        history = EXCLUDED.history,
        created_at = EXCLUDED.created_at
    `;
    inserted += 1;
    console.log(`✓ ${user.username}`);
  } catch (err) {
    skipped += 1;
    console.error(`✗ ${user.username}:`, err instanceof Error ? err.message : err);
  }
}

console.log(`\n完成：写入/更新 ${inserted}，跳过 ${skipped}`);
