/**
 * src/jobs/nightlyJournalAndBackup.ts
 * Cron job: 23:00 UTC (≈ 01:00 Europe/Rome)
 * Dumps D1 tables to JSON and posts to the log Telegram channel as a document.
 */

import { sendDocument, sendMessage } from "../lib/telegram.js";

export interface BackupEnv {
  DB: D1Database;
  TELEGRAM_BOT_TOKEN: string;
  LOG_CHANNEL_ID: string;
}

/**
 * Every table whose rows could not be rebuilt if the database were lost:
 * accounts and the payment ledger, support threads, learning history, and the
 * reviewed content (Persian translations, the 413 checked sign meanings).
 *
 * Left out on purpose:
 * - questions, topics: re-imported from the pinned bank
 *   (scripts/import-question-bank.ts).
 * - api_usage_logs, user_events: telemetry. Large and growing, and not needed
 *   to put a learner back where they were.
 *
 * A new table that holds user or business data belongs in this list.
 */
export const BACKUP_TABLES = [
  "users",
  "access_grants",
  "referrals",
  "access_reminders",
  "app_settings",
  "support_messages",
  "exam_sessions",
  "exam_answers",
  "review_queue",
  "vocab_items",
  "lesson_progress",
  "lesson_answers",
  "translations_cache",
  "content_reports",
  "content_revisions",
  "sign_meanings",
] as const;

async function dumpTable<T>(db: D1Database, table: string): Promise<T[]> {
  const result = await db.prepare(`SELECT * FROM ${table}`).all<T>();
  return result.results;
}

/** Plain-text alert to the log channel. A backup that fails quietly is no backup. */
async function alertBackupProblem(env: BackupEnv, problem: string): Promise<void> {
  await sendMessage(env.TELEGRAM_BOT_TOKEN, {
    chat_id: env.LOG_CHANNEL_ID,
    text: `پشتیبان‌گیری شبانه: ${problem}`,
  }).catch((e) => console.error("Backup alert could not be sent:", e));
}

export async function runNightlyBackup(env: BackupEnv): Promise<void> {
  const logChannel = env.LOG_CHANNEL_ID;
  if (!logChannel) {
    // The dump holds every user's data: never post it to a guessed channel.
    console.error("LOG_CHANNEL_ID is not set; nightly backup not sent");
    return;
  }
  const dateStr = new Date().toISOString().split("T")[0];
  const timestamp = new Date().toISOString();

  try {
    // Each table is read on its own, so one missing or failing table costs
    // that table only, and is named in the alert, instead of sinking the dump.
    const settled = await Promise.allSettled(BACKUP_TABLES.map((table) => dumpTable(env.DB, table)));
    const tables: Record<string, unknown[]> = {};
    const failedTables: string[] = [];
    settled.forEach((outcome, i) => {
      const table = BACKUP_TABLES[i];
      if (outcome.status === "fulfilled") {
        tables[table] = outcome.value;
      } else {
        failedTables.push(table);
        console.error(`Nightly backup could not read ${table}:`, outcome.reason);
      }
    });

    const count = (table: string) => tables[table]?.length ?? 0;
    const backupData = {
      backup_timestamp: timestamp,
      failed_tables: failedTables,
      tables,
      stats: {
        total_users: count("users"),
        total_sessions: count("exam_sessions"),
        total_answers: count("exam_answers"),
        total_vocab: count("vocab_items"),
        total_access_grants: count("access_grants"),
      },
    };

    // Compact JSON: Telegram refuses bot uploads over 50 MB, and indentation
    // only adds size. Any JSON viewer will pretty-print it for reading.
    const content = JSON.stringify(backupData);
    const filename = `patente_fa_backup_${dateStr}.json`;
    const caption =
      `💾 <b>پشتیبان‌گیری شبانه D1</b>\n📅 تاریخ: ${dateStr}\n` +
      `👥 کاربران: ${count("users")} | 📝 آزمون‌ها: ${count("exam_sessions")}`;

    const delivered = await sendDocument(env.TELEGRAM_BOT_TOKEN, logChannel, filename, content, caption);

    if (!delivered) {
      const sizeMb = (new TextEncoder().encode(content).length / (1024 * 1024)).toFixed(1);
      await alertBackupProblem(env, `فایل ${filename} (${sizeMb} MB) به کانال ارسال نشد. لاگ Worker را بررسی کنید.`);
    } else if (failedTables.length > 0) {
      await alertBackupProblem(env, `این جدول‌ها در فایل امشب نیستند: ${failedTables.join(", ")}`);
    }

    console.log(`Nightly backup ${delivered ? "sent" : "NOT sent"} to ${logChannel}`);
  } catch (error) {
    console.error("Failed to execute nightly backup job:", error);
    await alertBackupProblem(env, "اجرا با خطا متوقف شد. لاگ Worker را بررسی کنید.");
  }
}
