import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { allGunIds } from "./guns";
import { ensureSchema, getSql, hasDatabaseUrl } from "./db";
import type { ChallengeRecord, UserPublic, UserRecord } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const USERS_FILE = path.join(DATA_DIR, "users.json");

type Store = {
  users: UserRecord[];
};

type UserRow = {
  id: string;
  username: string;
  password_hash: string;
  password_salt: string;
  remaining: string[] | string;
  history: ChallengeRecord[] | string;
  created_at: string | Date;
};

/** 枪池变更后，清理无效 id，并按历史重算 remaining */
function sanitizeUser(user: UserRecord): UserRecord {
  const valid = new Set(allGunIds());
  const history = user.history
    .map((record) => ({
      ...record,
      success: typeof record.success === "boolean" ? record.success : null,
      guns: record.guns.filter((g) => valid.has(g.id)),
    }))
    .filter((record) => record.guns.length > 0);

  const used = new Set(history.flatMap((r) => r.guns.map((g) => g.id)));
  const remaining = allGunIds().filter((id) => !used.has(id));

  return { ...user, history, remaining };
}

function parseJsonField<T>(value: T | string, fallback: T): T {
  if (typeof value !== "string") return value ?? fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

/** Vercel 只读文件系统，没有 DATABASE_URL 时必须直接报错，避免 silent EROFS */
function assertDbConfigured() {
  if (process.env.VERCEL && !hasDatabaseUrl()) {
    throw new Error(
      "Vercel 未配置 DATABASE_URL。请在 Project → Settings → Environment Variables 添加后 Redeploy"
    );
  }
}

function rowToUser(row: UserRow): UserRecord {
  const createdAt =
    typeof row.created_at === "string"
      ? row.created_at
      : row.created_at.toISOString();

  return {
    id: row.id,
    username: row.username,
    passwordHash: row.password_hash,
    passwordSalt: row.password_salt,
    remaining: parseJsonField(row.remaining, []),
    history: parseJsonField(row.history, []),
    createdAt,
  };
}

async function ensureFileStore(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(USERS_FILE);
  } catch {
    await fs.writeFile(USERS_FILE, JSON.stringify({ users: [] }, null, 2), "utf8");
  }
}

async function readFileStore(): Promise<Store> {
  await ensureFileStore();
  const raw = await fs.readFile(USERS_FILE, "utf8");
  try {
    const parsed = JSON.parse(raw) as Store;
    return { users: Array.isArray(parsed.users) ? parsed.users : [] };
  } catch {
    return { users: [] };
  }
}

async function writeFileStore(store: Store): Promise<void> {
  await ensureFileStore();
  await fs.writeFile(USERS_FILE, JSON.stringify(store, null, 2), "utf8");
}

export function toPublicUser(user: UserRecord): UserPublic {
  const clean = sanitizeUser(user);
  return {
    id: clean.id,
    username: clean.username,
    remaining: clean.remaining,
    history: clean.history,
  };
}

async function findUserByUsernameDb(
  username: string
): Promise<UserRecord | null> {
  await ensureSchema();
  const db = getSql();
  const rows = (await db`
    SELECT id, username, password_hash, password_salt, remaining, history, created_at
    FROM users
    WHERE lower(username) = lower(${username})
    LIMIT 1
  `) as UserRow[];
  const row = rows[0];
  return row ? sanitizeUser(rowToUser(row)) : null;
}

async function findUserByIdDb(id: string): Promise<UserRecord | null> {
  await ensureSchema();
  const db = getSql();
  const rows = (await db`
    SELECT id, username, password_hash, password_salt, remaining, history, created_at
    FROM users
    WHERE id = ${id}
    LIMIT 1
  `) as UserRow[];
  const row = rows[0];
  return row ? sanitizeUser(rowToUser(row)) : null;
}

async function createUserDb(
  username: string,
  passwordHash: string,
  passwordSalt: string
): Promise<UserRecord> {
  await ensureSchema();
  const db = getSql();
  const user: UserRecord = {
    id: randomUUID(),
    username,
    passwordHash,
    passwordSalt,
    remaining: allGunIds(),
    history: [],
    createdAt: new Date().toISOString(),
  };

  try {
    await db`
      INSERT INTO users (
        id, username, password_hash, password_salt, remaining, history, created_at
      ) VALUES (
        ${user.id},
        ${user.username},
        ${user.passwordHash},
        ${user.passwordSalt},
        ${JSON.stringify(user.remaining)}::jsonb,
        ${JSON.stringify(user.history)}::jsonb,
        ${user.createdAt}::timestamptz
      )
    `;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (/unique|duplicate/i.test(message)) {
      throw new Error("USERNAME_TAKEN");
    }
    throw err;
  }

  return user;
}

async function updateUserDb(
  userId: string,
  updater: (user: UserRecord) => UserRecord
): Promise<UserRecord | null> {
  const current = await findUserByIdDb(userId);
  if (!current) return null;
  const next = sanitizeUser(updater(current));
  const db = getSql();
  await db`
    UPDATE users SET
      username = ${next.username},
      password_hash = ${next.passwordHash},
      password_salt = ${next.passwordSalt},
      remaining = ${JSON.stringify(next.remaining)}::jsonb,
      history = ${JSON.stringify(next.history)}::jsonb
    WHERE id = ${userId}
  `;
  return next;
}

export async function findUserByUsername(
  username: string
): Promise<UserRecord | null> {
  assertDbConfigured();
  if (hasDatabaseUrl()) return findUserByUsernameDb(username);
  const store = await readFileStore();
  const user = store.users.find(
    (u) => u.username.toLowerCase() === username.toLowerCase()
  );
  return user ? sanitizeUser(user) : null;
}

export async function findUserById(id: string): Promise<UserRecord | null> {
  assertDbConfigured();
  if (hasDatabaseUrl()) return findUserByIdDb(id);
  const store = await readFileStore();
  const user = store.users.find((u) => u.id === id);
  return user ? sanitizeUser(user) : null;
}

export async function createUser(
  username: string,
  passwordHash: string,
  passwordSalt: string
): Promise<UserRecord> {
  assertDbConfigured();
  if (hasDatabaseUrl()) {
    return createUserDb(username, passwordHash, passwordSalt);
  }

  const store = await readFileStore();
  if (
    store.users.some((u) => u.username.toLowerCase() === username.toLowerCase())
  ) {
    throw new Error("USERNAME_TAKEN");
  }

  const user: UserRecord = {
    id: randomUUID(),
    username,
    passwordHash,
    passwordSalt,
    remaining: allGunIds(),
    history: [],
    createdAt: new Date().toISOString(),
  };
  store.users.push(user);
  await writeFileStore(store);
  return user;
}

export async function updateUser(
  userId: string,
  updater: (user: UserRecord) => UserRecord
): Promise<UserRecord | null> {
  assertDbConfigured();
  if (hasDatabaseUrl()) return updateUserDb(userId, updater);

  const store = await readFileStore();
  const index = store.users.findIndex((u) => u.id === userId);
  if (index < 0) return null;
  const next = sanitizeUser(updater(sanitizeUser(store.users[index])));
  store.users[index] = next;
  await writeFileStore(store);
  return next;
}

export function todayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function makeChallengeRecord(
  guns: ChallengeRecord["guns"]
): ChallengeRecord {
  return {
    id: randomUUID(),
    date: todayKey(),
    guns,
    at: new Date().toISOString(),
    success: null,
  };
}
