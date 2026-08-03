import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { allGunIds } from "./guns";
import type { ChallengeRecord, UserPublic, UserRecord } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const USERS_FILE = path.join(DATA_DIR, "users.json");

type Store = {
  users: UserRecord[];
};

async function ensureStore(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(USERS_FILE);
  } catch {
    await fs.writeFile(USERS_FILE, JSON.stringify({ users: [] }, null, 2), "utf8");
  }
}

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

async function readStore(): Promise<Store> {
  await ensureStore();
  const raw = await fs.readFile(USERS_FILE, "utf8");
  try {
    const parsed = JSON.parse(raw) as Store;
    return { users: Array.isArray(parsed.users) ? parsed.users : [] };
  } catch {
    return { users: [] };
  }
}

async function writeStore(store: Store): Promise<void> {
  await ensureStore();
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

export async function findUserByUsername(
  username: string
): Promise<UserRecord | null> {
  const store = await readStore();
  const user = store.users.find(
    (u) => u.username.toLowerCase() === username.toLowerCase()
  );
  return user ? sanitizeUser(user) : null;
}

export async function findUserById(id: string): Promise<UserRecord | null> {
  const store = await readStore();
  const user = store.users.find((u) => u.id === id);
  return user ? sanitizeUser(user) : null;
}

export async function createUser(
  username: string,
  passwordHash: string,
  passwordSalt: string
): Promise<UserRecord> {
  const store = await readStore();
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
  await writeStore(store);
  return user;
}

export async function updateUser(
  userId: string,
  updater: (user: UserRecord) => UserRecord
): Promise<UserRecord | null> {
  const store = await readStore();
  const index = store.users.findIndex((u) => u.id === userId);
  if (index < 0) return null;
  const next = sanitizeUser(updater(sanitizeUser(store.users[index])));
  store.users[index] = next;
  await writeStore(store);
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
