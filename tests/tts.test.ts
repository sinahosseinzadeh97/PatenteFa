import assert from "node:assert/strict";
import test from "node:test";

import worker from "../src/index.js";
import { AI_CALLS_PER_HOUR } from "../src/lib/ai-budget.js";
import type { AppEnv } from "../src/types.js";
import { createSqliteD1, signedInitData } from "./helpers/sqlite-d1.js";

const BOT_TOKEN = "123456:tts-test";
const USER = 9301;
const SENTENCE = "Il conducente deve rallentare quando si avvicina a un incrocio";
const MP3 = new Uint8Array([0x49, 0x44, 0x33, 1, 2, 3]);

function setup(apiKey: string | undefined = "test-eleven-key") {
  const { db, raw } = createSqliteD1();
  raw.prepare(`INSERT INTO users (id, telegram_user_id, first_name, is_approved) VALUES (1, ?, 'A', 1)`).run(USER);

  const r2 = new Map<string, Uint8Array>();
  const env = {
    DB: db,
    TELEGRAM_BOT_TOKEN: BOT_TOKEN,
    ALLOWED_TELEGRAM_USER_IDS: "1",
    PRIMARY_ADMIN_TELEGRAM_USER_ID: "1",
    LOG_CHANNEL_ID: "-100",
    ELEVENLABS_API_KEY: apiKey,
    SIGNS: {
      async get(key: string) {
        const bytes = r2.get(key);
        return bytes ? { body: new Response(bytes).body } : null;
      },
      async put(key: string, value: ArrayBuffer) { r2.set(key, new Uint8Array(value)); },
    },
  } as unknown as AppEnv;

  const pending: Promise<unknown>[] = [];
  const ctx = { waitUntil(p: Promise<unknown>) { pending.push(p); }, passThroughOnException() {}, props: {} } as unknown as ExecutionContext;

  async function speak(text: unknown) {
    const response = await worker.fetch(
      new Request("https://example.test/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Telegram-InitData": signedInitData(BOT_TOKEN, USER) },
        body: JSON.stringify({ text }),
      }),
      env,
      ctx
    );
    await Promise.all(pending);
    return response;
  }
  return { raw, r2, speak };
}

function stubElevenLabs(respond: () => Response = () => new Response(MP3, { headers: { "Content-Type": "audio/mpeg" } })) {
  const calls: { url: string; init: RequestInit }[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    return respond();
  }) as typeof fetch;
  return { calls, restore: () => { globalThis.fetch = original; } };
}

test("generates Italian audio once, then serves repeats from R2 without calling ElevenLabs", async () => {
  const { raw, r2, speak } = setup();
  const eleven = stubElevenLabs();
  try {
    const first = await speak(SENTENCE);
    assert.equal(first.status, 200);
    assert.equal(first.headers.get("Content-Type"), "audio/mpeg");
    assert.deepEqual(new Uint8Array(await first.arrayBuffer()), MP3);

    assert.equal(eleven.calls.length, 1);
    const call = eleven.calls[0];
    assert.match(call.url, /^https:\/\/api\.elevenlabs\.io\/v1\/text-to-speech\/[A-Za-z0-9]+\?output_format=mp3_/);
    assert.equal((call.init.headers as Record<string, string>)["xi-api-key"], "test-eleven-key");
    const sent = JSON.parse(String(call.init.body));
    assert.equal(sent.text, SENTENCE);
    assert.equal(sent.language_code, "it");
    assert.equal(r2.size, 1);

    // Same sentence with stray whitespace is the same clip: no second paid call.
    const repeat = await speak(`  ${SENTENCE.replace(" deve ", "  deve ")} `);
    assert.equal(repeat.status, 200);
    assert.deepEqual(new Uint8Array(await repeat.arrayBuffer()), MP3);
    assert.equal(eleven.calls.length, 1);

    const usage = raw.prepare(`SELECT service, action, prompt_tokens FROM api_usage_logs`).all();
    assert.deepEqual(usage.map((row) => ({ ...row })), [{ service: "elevenlabs", action: "tts_italian", prompt_tokens: SENTENCE.length }]);
  } finally {
    eleven.restore();
  }
});

test("rejects empty, non-string and overlong text without calling ElevenLabs", async () => {
  const { speak } = setup();
  const eleven = stubElevenLabs();
  try {
    assert.equal((await speak("   ")).status, 400);
    assert.equal((await speak(42)).status, 400);
    assert.equal((await speak("a".repeat(2000))).status, 400);
    assert.equal(eleven.calls.length, 0);
  } finally {
    eleven.restore();
  }
});

test("new clips count against the shared AI budget, while cached clips keep playing", async () => {
  const { raw, speak } = setup();
  const eleven = stubElevenLabs();
  try {
    assert.equal((await speak(SENTENCE)).status, 200);
    const log = raw.prepare(`INSERT INTO api_usage_logs (user_id, service, action) VALUES (1, 'openai', 'translate_question_text')`);
    for (let i = 1; i < AI_CALLS_PER_HOUR; i++) log.run(); // + the TTS row above = exactly at the cap

    const overBudget = await speak("Una frase nuova");
    assert.equal(overBudget.status, 429);
    assert.equal(((await overBudget.json()) as { aiBudgetExceeded?: boolean }).aiBudgetExceeded, true);
    assert.equal(eleven.calls.length, 1);
    assert.equal((await speak(SENTENCE)).status, 200);
  } finally {
    eleven.restore();
  }
});

test("an ElevenLabs failure returns 502 and caches nothing", async () => {
  const { r2, speak } = setup();
  const eleven = stubElevenLabs(() => new Response("quota exceeded", { status: 401 }));
  try {
    assert.equal((await speak(SENTENCE)).status, 502);
    assert.equal(r2.size, 0);
  } finally {
    eleven.restore();
  }
});

test("without an ElevenLabs key the route answers 503 and never calls out", async () => {
  const { speak } = setup("");
  const eleven = stubElevenLabs();
  try {
    assert.equal((await speak(SENTENCE)).status, 503);
    assert.equal(eleven.calls.length, 0);
  } finally {
    eleven.restore();
  }
});
