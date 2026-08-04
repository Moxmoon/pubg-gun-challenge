import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

let sql: NeonQueryFunction<false, false> | null = null;
let schemaReady: Promise<void> | null = null;

/** 从环境变量里抽出真正的 postgres 连接串（防止误粘贴了命令行） */
export function resolveDatabaseUrl(
  raw = process.env.DATABASE_URL
): string | null {
  if (!raw) return null;
  const match = raw.match(/postgres(?:ql)?:\/\/\S+/i);
  if (match) {
    return match[0].replace(/[\r\n]+$/, "").trim();
  }
  const trimmed = raw.trim();
  return trimmed || null;
}

export function hasDatabaseUrl(): boolean {
  return Boolean(resolveDatabaseUrl());
}

export function getSql(): NeonQueryFunction<false, false> {
  const url = resolveDatabaseUrl();
  if (!url) {
    throw new Error("DATABASE_URL is not set");
  }
  if (!sql) {
    sql = neon(url);
  }
  return sql;
}

export async function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      const db = getSql();
      await db`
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
      await db`
        CREATE UNIQUE INDEX IF NOT EXISTS users_username_lower_idx
        ON users (lower(username))
      `;
    })().catch((err) => {
      schemaReady = null;
      throw err;
    });
  }
  await schemaReady;
}
