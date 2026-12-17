import { mkdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import type { Profile, Room, Cup } from "../game/shared";
import type { Game, Mode } from "../game/engine";
import { createClient } from "redis";
import type { PrismaClient } from "@prisma/client";

export type User = Omit<Profile, "admin"> & {
  hash?: string;
  secret?: { purpose: string; digest: string; end: number };
  ban?: boolean;
  leader?: string;
  group?: string[];
  invites?: string[];
  muted?: boolean;
};
export type Ticket = {
  id: string;
  mode: Mode;
  count: number;
  at: number;
  ping: number;
};
type Tables = {
  Account: User;
  Session: { owner: string; expires: number };
  Room: Room & { password?: string };
  Tournament: Cup;
  Report: { from: string; to: string; text: string; at: number };
  Config: {
    season: string;
    announcement: string;
    disabled: string[];
    retired: string[];
    hiddenBadges?: string[];
    bonus: number;
  };
  Ticket: Ticket;
  Match: Game;
  GameEvent: object;
  Transfer: object;
  Audit: object;
};
type Key = keyof Tables;
const loaded: Key[] = [
  "Account",
  "Session",
  "Room",
  "Tournament",
  "Report",
  "Config",
  "Ticket",
];
const tables = new Map<Key, Map<string, string>>();
const table = (t: Key) => {
  if (!tables.has(t)) tables.set(t, new Map());
  return tables.get(t)!;
};
const changes = new Map<string, { t: Key; id: string; value?: string }>();
const key = (t: Key, id: string) => t + ":" + id;
export function get<T extends Key>(t: T, id: string): Tables[T] | undefined {
  const pending = changes.get(key(t, id));
  const s = pending ? pending.value : table(t).get(id);
  return s ? JSON.parse(s) : undefined;
}
export function all<T extends Key>(t: T) {
  const ids = new Set(table(t).keys());
  for (const row of changes.values()) if (row.t === t) ids.add(row.id);
  return Array.from(ids, (id) => get(t, id)).filter(Boolean) as Tables[T][];
}
export function save<T extends Key>(t: T, id: string, value?: Tables[T]) {
  changes.set(key(t, id), { t, id, value: JSON.stringify(value) });
}
export const config = () =>
  get("Config", "active") || {
    season: "Season 1",
    announcement: "",
    disabled: [] as string[],
    retired: [] as string[],
    bonus: 20,
  };
let db: DatabaseSync | undefined,
  pg: PrismaClient | undefined,
  redis: ReturnType<typeof createClient> | undefined;
export async function open() {
  if (process.env.DATABASE_URL) {
    const { PrismaClient } = await import("@prisma/client");
    pg = new PrismaClient();
    for (const t of loaded) {
      const rows = await pg.$queryRawUnsafe<{ id: string; value: unknown }[]>(
        'SELECT id,value FROM "' + t + '"',
      );
      for (const row of rows) table(t).set(row.id, JSON.stringify(row.value));
    }
  } else {
    mkdirSync("data", { recursive: true });
    db = new DatabaseSync(process.env.LOCAL_DB || "data/skies.sqlite");
    db.exec(
      "PRAGMA journal_mode=WAL;CREATE TABLE IF NOT EXISTS records (kind TEXT,id TEXT,value TEXT,PRIMARY KEY(kind,id))",
    );
    for (const t of loaded)
      for (const row of db
        .prepare("SELECT id,value FROM records WHERE kind=?")
        .all(t))
        table(t).set(String(row.id), String(row.value));
  }
  if (process.env.REDIS_URL) {
    redis = createClient({
      url: process.env.REDIS_URL,
      disableOfflineQueue: true,
    });
    redis.on("error", () => console.warn("Redis unavailable"));
    await redis.connect();
    for (const t of ["Room", "Ticket"] as const)
      for (const [id, v] of table(t))
        await redis.set("skies:" + key(t, id), v, { EX: 86400 });
  }
}
const appendOnly = (t: Key) =>
  ["Match", "Transfer", "Audit", "GameEvent"].includes(t);
async function flush() {
  const rows = Array.from(changes.values());
  if (!rows.length) return;
  if (db) {
    db.exec("BEGIN IMMEDIATE");
    try {
      for (const { t, id, value } of rows)
        if (value)
          db.prepare(
            appendOnly(t)
              ? "INSERT INTO records VALUES (?,?,?)"
              : "INSERT OR REPLACE INTO records VALUES (?,?,?)",
          ).run(t, id, value);
        else db.prepare("DELETE FROM records WHERE kind=? AND id=?").run(t, id);
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  } else if (pg) {
    // Table names come from the closed Tables union. All data are bound parameters.
    await pg.$transaction(
      rows.map(({ t, id, value }) =>
        value
          ? pg!.$executeRawUnsafe(
              'INSERT INTO "' +
                t +
                '" (id,value) VALUES ($1,$2::jsonb)' +
                (appendOnly(t)
                  ? ""
                  : " ON CONFLICT (id) DO UPDATE SET value=excluded.value,updated=now()"),
              id,
              value,
            )
          : pg!.$executeRawUnsafe('DELETE FROM "' + t + '" WHERE id=$1', id),
      ),
    );
  }
  for (const { t, id, value } of rows) {
    if (loaded.includes(t)) {
      if (value) table(t).set(id, value);
      else table(t).delete(id);
    }
    if (redis && (t === "Room" || t === "Ticket")) {
      const k = "skies:" + key(t, id);
      void (value ? redis.set(k, value, { EX: 86400 }) : redis.del(k)).catch(
        () => {},
      );
    }
  }
}
let tail: Promise<unknown> = Promise.resolve();
export function serial<T>(task: () => T | Promise<T>): Promise<T> {
  const result = tail.then(async () => {
    try {
      const out = await task();
      await flush();
      return out;
    } finally {
      changes.clear();
    }
  });
  tail = result.catch(() => {});
  return result;
}
export async function close() {
  await tail;
  db?.close();
  await pg?.$disconnect();
  if (redis?.isOpen) await redis.quit();
}

export function sessions() {
  return [...table("Session").keys()]
    .map((k) => [k, get("Session", k)!] as const)
    .filter(([, v]) => v);
}

export async function recent(t: "Match" | "Audit" | "GameEvent", limit = 50) {
  if (db)
    return db
      .prepare(
        "SELECT value FROM records WHERE kind=? ORDER BY rowid DESC LIMIT ?",
      )
      .all(t, limit)
      .map((x) => JSON.parse(String(x.value)));
  const rows = await pg!.$queryRawUnsafe<{ value: any }[]>(
    'SELECT value FROM "' + t + '" ORDER BY updated DESC LIMIT $1',
    limit,
  );
  return rows.map((r) => r.value);
}
export async function readiness() {
  if (db) db.prepare("SELECT 1").get();
  else await pg!.$queryRawUnsafe("SELECT 1");
  if (redis) {
    if (!redis.isReady) throw Error("Cache offline");
    await redis.ping();
  }
  return { storage: db ? "sqlite" : "postgresql", cache: !!redis };
}
