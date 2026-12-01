/**
 * src/api/tts.ts
 * POST /api/tts — Italian audio for devices whose WebView has no Italian
 * speech voice (Android Telegram reads Italian with an English accent).
 * ElevenLabs renders each distinct sentence once; R2 keeps the MP3, so every
 * later tap, by any learner, is a free cache read. New renders count against
 * the same per-user budget as OpenAI calls (one api_usage_logs row each).
 */

import { Hono } from "hono";
import { assertAiBudget } from "../lib/ai-budget.js";
import type { AppEnv, AppVariables } from "../types.js";

/** Carmelo La Rosa: native Italian, e-learning voice from the ElevenLabs Voice Library. */
const VOICE_ID = "HuK8QKF35exsCh2e7fLT";
/** Supports Italian + language_code, at half the per-character price of multilingual_v2. */
const MODEL_ID = "eleven_flash_v2_5";
const USD_PER_CHAR = 0.04 / 1000;
/** The longest bank question is 300 characters; lessons only voice bank text and short terms. */
const MAX_CHARS = 400;

const tts = new Hono<{ Bindings: AppEnv; Variables: AppVariables }>();

function mp3(body: ReadableStream | ArrayBuffer | null): Response {
  return new Response(body, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "private, max-age=86400" } });
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

tts.post("/", async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as { text?: unknown };
  const text = typeof body.text === "string" ? body.text.replace(/\s+/g, " ").trim() : "";
  if (!text || text.length > MAX_CHARS) return c.json({ error: "Invalid text" }, 400);

  // Model and voice are part of the key so switching either never replays old audio.
  const key = `tts/${MODEL_ID}/${VOICE_ID}/${await sha256Hex(text)}.mp3`;
  const cached = await c.env.SIGNS.get(key);
  if (cached) return mp3(cached.body);

  if (!c.env.ELEVENLABS_API_KEY) return c.json({ error: "Italian audio is not configured" }, 503);

  const userId = c.get("userId");
  await assertAiBudget(c.env.DB, userId); // over budget → app.onError answers 429; cache hits above stay free

  const upstream = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}?output_format=mp3_44100_64`, {
    method: "POST",
    headers: { "xi-api-key": c.env.ELEVENLABS_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ text, model_id: MODEL_ID, language_code: "it" }),
  }).catch(() => null);
  if (!upstream?.ok) {
    console.error(`[tts] ElevenLabs HTTP ${upstream?.status ?? "network error"}`);
    return c.json({ error: "Italian audio is unavailable right now" }, 502);
  }

  const audio = await upstream.arrayBuffer();
  await c.env.SIGNS.put(key, audio, { httpMetadata: { contentType: "audio/mpeg" } });
  // prompt_tokens holds characters here: ElevenLabs bills per character, not per token.
  c.executionCtx.waitUntil(
    c.env.DB.prepare(
      `INSERT INTO api_usage_logs (user_id, service, model, action, prompt_tokens, completion_tokens, estimated_cost_usd)
       VALUES (?, 'elevenlabs', ?, 'tts_italian', ?, 0, ?)`
    )
      .bind(userId, MODEL_ID, text.length, text.length * USD_PER_CHAR)
      .run()
      .catch(() => {})
  );
  return mp3(audio);
});

export { tts };
