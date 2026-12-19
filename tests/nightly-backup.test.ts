/**
 * The nightly backup is the only copy of the data that lives outside
 * Cloudflare. It must carry the payment ledger, support threads and reviewed
 * sign meanings, survive one bad table, and say so loudly when it fails.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { BACKUP_TABLES, runNightlyBackup } from "../src/jobs/nightlyJournalAndBackup.js";
import { createSqliteD1 } from "./helpers/sqlite-d1.js";

const BOT_TOKEN = "123456:test-token";
const CHANNEL = "-100777";

type Sent = { method: string; chat_id?: string; text?: string; caption?: string; parse_mode?: string; document?: any };

let sent: Sent[] = [];
let uploadStatus = 200;
const realFetch = globalThis.fetch;

test.beforeEach(() => {
  sent = [];
  uploadStatus = 200;
  globalThis.fetch = (async (url: unknown, init?: RequestInit) => {
    const method = String(url).split("/").pop() ?? "";
    if (init?.body instanceof FormData) {
      const form = init.body;
      const file = form.get("document") as File;
      sent.push({
        method,
        chat_id: String(form.get("chat_id")),
        caption: String(form.get("caption") ?? ""),
        parse_mode: form.get("parse_mode") ? String(form.get("parse_mode")) : undefined,
        document: JSON.parse(await file.text()),
      });
      return new Response(JSON.stringify({ ok: uploadStatus === 200 }), { status: uploadStatus });
    }
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    sent.push({ method, chat_id: String(body.chat_id), text: body.text });
    return new Response(JSON.stringify({ ok: true, result: { message_id: 1 } }));
  }) as typeof fetch;
});
test.afterEach(() => { globalThis.fetch = realFetch; });

function seededDb() {
  const { db, raw } = createSqliteD1();
  raw.prepare(`INSERT INTO users (id, telegram_user_id, first_name, is_approved) VALUES (1, 5001, 'Learner', 1)`).run();
  raw.prepare(`INSERT INTO users (id, telegram_user_id, first_name, is_approved) VALUES (2, 5002, 'Friend', 1)`).run();
  raw.prepare(`INSERT INTO access_grants (user_id, kind, days, expires_at, amount_eur) VALUES (1, 'paid', 30, datetime('now', '+30 days'), 18)`).run();
  raw.prepare(`INSERT INTO referrals (invitee_user_id, referrer_user_id) VALUES (2, 1)`).run();
  raw.prepare(`INSERT INTO support_messages (user_id, direction, body) VALUES (1, 'in', 'سلام')`).run();
  raw.prepare(`INSERT INTO sign_meanings (image_url, slug, name_it, name_fa, meaning_fa) VALUES ('/images/signs/1.png', 'stop', 'FERMARSI E DARE PRECEDENZA', 'ایست', 'توقف کامل و رعایت حق تقدم')`).run();
  return { db, raw };
}

const env = (db: D1Database) => ({ DB: db, TELEGRAM_BOT_TOKEN: BOT_TOKEN, LOG_CHANNEL_ID: CHANNEL });
const uploads = () => sent.filter((m) => m.method === "sendDocument");
const alerts = () => sent.filter((m) => m.method === "sendMessage");

test("the backup carries the payment ledger, referrals, support threads and sign meanings", async () => {
  const { db } = seededDb();
  await runNightlyBackup(env(db));

  assert.equal(uploads().length, 1);
  const backup = uploads()[0].document;
  assert.deepEqual(Object.keys(backup.tables).sort(), [...BACKUP_TABLES].sort());
  assert.deepEqual(backup.failed_tables, []);
  assert.equal(backup.tables.access_grants.length, 1);
  assert.equal(backup.tables.access_grants[0].amount_eur, 18);
  assert.equal(backup.tables.referrals.length, 1);
  assert.equal(backup.tables.support_messages.length, 1);
  assert.equal(backup.tables.sign_meanings.length, 1);
  assert.equal(backup.stats.total_access_grants, 1);
  assert.deepEqual(alerts(), [], "a clean backup sends no alert");
});

test("the caption is sent as HTML, so its bold title renders instead of showing tags", async () => {
  const { db } = seededDb();
  await runNightlyBackup(env(db));
  assert.equal(uploads()[0].parse_mode, "HTML");
  assert.match(uploads()[0].caption!, /<b>/);
});

test("one unreadable table costs only that table, and the channel is told which", async () => {
  const { db, raw } = seededDb();
  raw.exec("DROP TABLE referrals");
  await runNightlyBackup(env(db));

  assert.equal(uploads().length, 1, "the rest of the data is still backed up");
  const backup = uploads()[0].document;
  assert.deepEqual(backup.failed_tables, ["referrals"]);
  assert.equal(backup.tables.access_grants.length, 1);
  assert.equal(alerts().length, 1);
  assert.equal(alerts()[0].chat_id, CHANNEL);
  assert.match(alerts()[0].text!, /referrals/);
});

test("a rejected upload raises an alert instead of failing silently", async () => {
  const { db } = seededDb();
  uploadStatus = 413;
  await runNightlyBackup(env(db));

  assert.equal(uploads().length, 1);
  assert.equal(alerts().length, 1);
  assert.equal(alerts()[0].chat_id, CHANNEL);
  assert.match(alerts()[0].text!, /patente_fa_backup_\d{4}-\d{2}-\d{2}\.json/);
  assert.match(alerts()[0].text!, /MB/);
});

test("telemetry and the re-importable question bank stay out of the file", () => {
  for (const table of ["questions", "topics", "api_usage_logs", "user_events"]) {
    assert.ok(!(BACKUP_TABLES as readonly string[]).includes(table), table);
  }
});
