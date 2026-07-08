import Database from "better-sqlite3";
import { join } from "path";
import { existsSync, mkdirSync } from "fs";
import { WebhookEvent } from "./types";

const DATA_DIR = join(__dirname, "..", "data");
if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });

const db = new Database(join(DATA_DIR, "inbox.db"));

db.exec(`
  CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    label TEXT DEFAULT '',
    method TEXT NOT NULL,
    path TEXT NOT NULL,
    headers TEXT NOT NULL,
    body TEXT DEFAULT '',
    query TEXT DEFAULT '{}',
    received_at TEXT NOT NULL,
    replayed_at TEXT,
    replay_status INTEGER
  )
`);

function rowToEvent(row: Record<string, unknown>): WebhookEvent {
  return {
    id: row.id as number,
    label: row.label as string,
    method: row.method as string,
    path: row.path as string,
    headers: JSON.parse(row.headers as string),
    body: row.body as string,
    query: JSON.parse(row.query as string),
    receivedAt: row.received_at as string,
    replayedAt: (row.replayed_at as string) || null,
    replayStatus: (row.replay_status as number) ?? null,
  };
}

export function insertEvent(
  method: string,
  path: string,
  headers: Record<string, string>,
  body: string,
  query: Record<string, string>,
  label = ""
): WebhookEvent {
  const now = new Date().toISOString();
  const result = db.prepare(
    `INSERT INTO events (label, method, path, headers, body, query, received_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(label, method, path, JSON.stringify(headers), body, JSON.stringify(query), now);

  return getEvent(result.lastInsertRowid as number)!;
}

export function getEvent(id: number): WebhookEvent | null {
  const row = db.prepare("SELECT * FROM events WHERE id = ?").get(id);
  return row ? rowToEvent(row as Record<string, unknown>) : null;
}

export function listEvents(label?: string, limit = 100): WebhookEvent[] {
  let rows;
  if (label) {
    rows = db.prepare(
      "SELECT * FROM events WHERE label = ? ORDER BY id DESC LIMIT ?"
    ).all(label, limit);
  } else {
    rows = db.prepare(
      "SELECT * FROM events ORDER BY id DESC LIMIT ?"
    ).all(limit);
  }
  return (rows as Record<string, unknown>[]).map(rowToEvent);
}

export function deleteEvent(id: number): boolean {
  const result = db.prepare("DELETE FROM events WHERE id = ?").run(id);
  return result.changes > 0;
}

export function clearEvents(): number {
  const result = db.prepare("DELETE FROM events").run();
  return result.changes;
}

export function markReplayed(id: number, status: number) {
  db.prepare(
    "UPDATE events SET replayed_at = ?, replay_status = ? WHERE id = ?"
  ).run(new Date().toISOString(), status, id);
}

export function getStats() {
  const total = db.prepare("SELECT COUNT(*) as c FROM events").get() as { c: number };
  const replayed = db.prepare(
    "SELECT COUNT(*) as c FROM events WHERE replayed_at IS NOT NULL"
  ).get() as { c: number };
  const labels = db.prepare(
    "SELECT label, COUNT(*) as c FROM events GROUP BY label"
  ).all() as { label: string; c: number }[];

  return { total: total.c, replayed: replayed.c, labels };
}