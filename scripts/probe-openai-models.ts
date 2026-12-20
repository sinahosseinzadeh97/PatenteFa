/**
 * scripts/probe-openai-models.ts — live check before changing the OPENAI_MODEL
 * or OPENAI_VISION_MODEL secret in production.
 *
 *   npx tsx scripts/probe-openai-models.ts                        # code defaults
 *   npx tsx scripts/probe-openai-models.ts gpt-6-luna gpt-6-luna  # [text] [vision]
 *
 * Runs the app's own calls once each against the real API: same prompts, same
 * request shape. A model that rejects a parameter fails here, not for students.
 * Costs well under $0.01. The key is read from .dev.vars first, because the
 * shell's OPENAI_API_KEY may point at a local Ollama.
 */
import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import {
  analyzeGrammar,
  explainTheory,
  suggestVocabTranslation,
  translateQuestion,
} from "../src/lib/openai.js";

const file = existsSync(".dev.vars") ? parseEnv(readFileSync(".dev.vars", "utf8")) : {};
const env = {
  OPENAI_API_KEY: file.OPENAI_API_KEY ?? process.env.OPENAI_API_KEY ?? "",
  OPENAI_MODEL: process.argv[2],
  OPENAI_VISION_MODEL: process.argv[3],
};

if (!env.OPENAI_API_KEY.startsWith("sk-") || env.OPENAI_API_KEY === "sk-...") {
  console.error("No OpenAI key: set OPENAI_API_KEY=sk-... in .dev.vars (gitignored). Nothing was sent.");
  process.exit(1);
}

// The app's errors carry only the HTTP status; OpenAI's body names the parameter.
const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const res = await realFetch(input, init);
  if (!res.ok) console.error(`  OpenAI said: ${await res.clone().text()}`);
  return res;
};

const TEXT = "È vietato sorpassare quando non si ha la visibilità necessaria."; // VERO
// 279.png is PASSAGGIO OBBLIGATORIO A DESTRA (arrow down-right). Without the
// stored sign name, gpt-4o read it as A SINISTRA 3/3 (test-sign-grounding.ts).
const SIGN_TEXT = "Il segnale raffigurato obbliga a passare a destra dell'ostacolo."; // VERO
const SIGN_URL = "https://patentefarsi.online/images/signs/279.png";

const checks: [string, () => Promise<unknown>][] = [
  ["text question: translation + explanation", () => translateQuestion(env, TEXT, 1)],
  ["sign image: read it as DESTRA, never SINISTRA", () => translateQuestion(env, SIGN_TEXT, 1, SIGN_URL)],
  ["theory (no JSON mode, 1100 tokens)", () => explainTheory(env, TEXT, 1)],
  ["vocab (100-token budget)", () => suggestVocabTranslation(env, "sorpasso")],
  ["grammar (JSON + repair pass)", () => analyzeGrammar(env, TEXT)],
];

async function main() {
  let failed = 0;
  for (const [name, run] of checks) {
    try {
      const output = JSON.stringify(await run(), null, 1);
      // An empty answer means the token budget went to reasoning, not to text.
      if (!output || output === '""' || /: ""/.test(output)) throw new Error(`empty answer: ${output}`);
      console.log(`✓ ${name}\n${output.slice(0, 1500)}\n`);
    } catch (error) {
      failed++;
      console.error(`✗ ${name}: ${error instanceof Error ? error.message : String(error)}\n`);
    }
  }
  console.log(failed ? `${failed} of ${checks.length} failed — do not switch production.` : "All passed. Read the Persian before switching.");
  process.exitCode = failed ? 1 : 0;
}

main();
