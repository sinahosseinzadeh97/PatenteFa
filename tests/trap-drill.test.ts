/**
 * The trap drill (features.md §54): src/lib/trap-drill.ts builds pairs from every
 * lesson trap step; GET /api/learn/traps serves one round.
 */
import assert from "node:assert/strict";
import test from "node:test";

import worker from "../src/index.js";
import { CHAPTERS } from "../src/content/lessons.js";
import { RETIRED_QUESTIONS } from "../src/content/retired-questions.js";
import { TRAP_ROUND_SIZE, buildTrapPool, trapRound } from "../src/lib/trap-drill.js";
import type { AppEnv } from "../src/types.js";
import { createSqliteD1, signedInitData } from "./helpers/sqlite-d1.js";

const RETIRED = new Set(RETIRED_QUESTIONS.map((q) => q.sourceId));
const TRAP_STEPS = CHAPTERS.flatMap((chapter) =>
  chapter.lessons.flatMap((lesson) => lesson.steps.filter((step) => step.kind === "trap"))
);

/** Deterministic stand-in for Math.random. */
function seeded(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

test("every lesson trap step becomes one drill pair: one VERO, one FALSO, each the other's twin", () => {
  const pool = buildTrapPool(CHAPTERS, RETIRED);
  assert.ok(TRAP_STEPS.length >= 200, `only ${TRAP_STEPS.length} trap steps; did the content move?`);
  assert.equal(pool.length, TRAP_STEPS.length, "a trap step is not one VERO + one FALSO, or touches a retired question");
  for (const [a, b] of pool) {
    assert.notEqual(a.answer, b.answer, `trap «${a.trap.title}» has two statements with the same answer`);
    assert.equal(a.twin.sourceId, b.sourceId);
    assert.equal(b.twin.sourceId, a.sourceId);
    const lesson = CHAPTERS.flatMap((c) => c.lessons).find((l) => l.id === a.trap.lessonId);
    const step = lesson?.steps[a.trap.step];
    assert.ok(step && step.kind === "trap" && step.title === a.trap.title, `«${a.trap.title}» points at the wrong lesson step`);
  }
});

test("a pair that touches a retired question is left out whole", () => {
  const [first] = buildTrapPool(CHAPTERS, new Set());
  const pool = buildTrapPool(CHAPTERS, new Set([first[1].sourceId]));
  assert.equal(pool.length, TRAP_STEPS.length - 1);
  assert.ok(pool.every((pair) => pair.every((item) => item.sourceId !== first[0].sourceId)), "its twin is still asked");
});

test("a round asks statements from different pairs, so no feedback twin is asked later", () => {
  const pool = buildTrapPool(CHAPTERS, RETIRED);
  for (let seed = 1; seed <= 50; seed++) {
    const round = trapRound(pool, TRAP_ROUND_SIZE, seeded(seed));
    assert.equal(round.length, TRAP_ROUND_SIZE);
    const asked = new Set(round.map((item) => item.sourceId));
    assert.equal(asked.size, TRAP_ROUND_SIZE, "a statement is asked twice");
    assert.ok(round.every((item) => !asked.has(item.twin.sourceId)), "a twin shown as feedback is also asked");
  }
  const answers = new Set(Array.from({ length: 20 }, (_, i) => trapRound(pool, 10, seeded(i + 1))).flat().map((item) => item.answer));
  assert.deepEqual([...answers].sort(), [0, 1], "rounds never ask one of the two answers");
});

test("GET /api/learn/traps needs a signed-in learner and returns one round with twins", async () => {
  const BOT_TOKEN = "123456:trap-drill-test";
  const { db, raw } = createSqliteD1();
  raw.prepare(`INSERT INTO users (id, telegram_user_id, first_name, is_approved) VALUES (?, ?, ?, 1)`).run(1, 7101, "A");
  const env = {
    DB: db,
    TELEGRAM_BOT_TOKEN: BOT_TOKEN,
    ALLOWED_TELEGRAM_USER_IDS: "1",
    PRIMARY_ADMIN_TELEGRAM_USER_ID: "1",
    LOG_CHANNEL_ID: "-100",
  } as AppEnv;
  const ctx = { waitUntil() {}, passThroughOnException() {}, props: {} } as unknown as ExecutionContext;
  const get = (headers: Record<string, string>) =>
    worker.fetch(new Request("https://example.test/api/learn/traps", { headers }), env, ctx);

  assert.equal((await get({})).status, 401);
  const response = await get({ "X-Telegram-InitData": signedInitData(BOT_TOKEN, 7101) });
  assert.equal(response.status, 200);
  const body = (await response.json()) as { items: any[]; pairs: number };
  assert.equal(body.items.length, TRAP_ROUND_SIZE);
  assert.equal(body.pairs, TRAP_STEPS.length);
  for (const item of body.items) {
    assert.ok(item.textIt && item.why && item.translation && item.twin?.textIt && item.trap?.lessonId);
    assert.notEqual(item.answer, item.twin.answer);
  }
});
