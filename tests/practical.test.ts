/**
 * The practical exam screen (features.md §55): examiner-command content, one drill round
 * (src/lib/practical-drill.ts), GET /api/learn/practical, the screen, and the drill client.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

import worker from "../src/index.js";
import { COMMAND_SETS, LEARNER_PHRASES, PRACTICAL_GUIDE, audioPath } from "../src/content/practical.js";
import { CHOICE_COUNT, ROUND_SIZE, practicalRound } from "../src/lib/practical-drill.js";
import { renderPracticalScreen } from "../src/app/screens/practical.js";
import type { AppEnv } from "../src/types.js";
import { createSqliteD1, signedInitData } from "./helpers/sqlite-d1.js";

const COMMANDS = COMMAND_SETS.flatMap((set) => set.commands);

/** Deterministic random source, so a failing round can be replayed. */
function seeded(seed: number): () => number {
  let s = seed;
  return () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
}

test("every command set can fill four choices with distinct Persian meanings", () => {
  for (const set of COMMAND_SETS) {
    assert.ok(set.commands.length >= CHOICE_COUNT, `set «${set.id}» has fewer than ${CHOICE_COUNT} commands`);
    const meanings = set.commands.map((command) => command.fa);
    assert.equal(new Set(meanings).size, meanings.length, `set «${set.id}» repeats a Persian meaning; two choices would both be right`);
  }
  assert.ok(COMMANDS.length >= 40, "the drill lost most of its commands");
});

test("each command is unique and short enough to save to the word list", () => {
  const seen = new Set<string>();
  for (const command of [...COMMANDS, ...LEARNER_PHRASES]) {
    assert.ok(command.it.trim() && command.fa.trim(), `empty command: ${JSON.stringify(command)}`);
    assert.ok(!seen.has(command.it), `«${command.it}» is listed twice`);
    assert.ok(command.it.length <= 80, `«${command.it}» is longer than POST /api/vocab accepts`);
    seen.add(command.it);
  }
});

test("every command and phrase has its own recorded MP3 in public/", () => {
  const paths = [...COMMANDS, ...LEARNER_PHRASES].map((command) => audioPath(command.it));
  assert.equal(new Set(paths).size, paths.length, "two phrases fold to the same audio file name");
  for (const path of paths) {
    const file = `public${path}`;
    assert.ok(existsSync(file), `${file} is missing: record the new or edited text with ElevenLabs (features.md §55)`);
    const head = readFileSync(file).subarray(0, 3);
    assert.ok(head.toString("latin1") === "ID3" || (head[0] === 0xff && (head[1] & 0xe0) === 0xe0), `${file} is not an MP3`);
  }
});

test("commands use the glossary headword for the road words they name", () => {
  const headword: Array<[RegExp, string]> = [
    [/\brotatoria\b|\brotonda\b/, "میدان"],
    [/\bincrocio\b/, "تقاطع"],
    [/\bcorsia\b/, "خطِ عبور"],
    [/\bautostrada\b/, "آزادراه"],
    [/\banabbaglianti\b/, "نورِ پایین"],
    [/\babbaglianti\b/, "نورِ بالا"],
    [/\bsemaforo\b/, "چراغ راهنمایی"],
    [/\bclacson\b/, "بوق"],
    [/\bretromarcia\b/, "دنده‌عقب"],
  ];
  for (const command of COMMANDS) {
    for (const [italian, persian] of headword) {
      if (italian.test(command.it)) assert.ok(command.fa.includes(persian), `«${command.it}» should say «${persian}»: ${command.fa}`);
    }
    assert.ok(!command.fa.includes("بزرگراه"), `«${command.it}»: autostrada is «آزادراه», never «بزرگراه»`);
  }
});

test("a round has ten different commands, each with one right meaning among its own set", () => {
  const round = practicalRound(COMMAND_SETS, ROUND_SIZE, seeded(42));
  assert.equal(round.length, ROUND_SIZE);
  assert.equal(new Set(round.map((item) => item.it)).size, ROUND_SIZE);
  for (const item of round) {
    const set = COMMAND_SETS.find((candidate) => candidate.id === item.set)!;
    assert.equal(item.audio, audioPath(item.it));
    assert.equal(item.choices.length, CHOICE_COUNT);
    assert.equal(new Set(item.choices).size, CHOICE_COUNT, `duplicate choice for «${item.it}»`);
    assert.equal(item.choices.filter((choice) => choice === item.fa).length, 1);
    for (const choice of item.choices) {
      assert.ok(set.commands.some((command) => command.fa === choice), `«${choice}» is not from set «${set.id}»`);
    }
  }
});

test("rounds differ and the right answer is not always in the same place", () => {
  const random = seeded(7);
  const positions = new Set<number>();
  const firsts = new Set<string>();
  for (let i = 0; i < 20; i++) {
    const round = practicalRound(COMMAND_SETS, ROUND_SIZE, random);
    firsts.add(round[0].it);
    for (const item of round) positions.add(item.choices.indexOf(item.fa));
  }
  assert.ok(firsts.size > 5, "rounds keep starting with the same command");
  assert.equal(positions.size, CHOICE_COUNT, "the right answer sticks to some positions");
});

test("the guide keeps its sourced numbers and every section cites an https source", () => {
  const text = PRACTICAL_GUIDE.flatMap((section) => section.points).join(" ");
  assert.match(text, /۱۲ ماه/, "foglio rosa validity (art. 122 c.6)");
  assert.match(text, /یک ماه بعد از صدورِ مجوز/, "first practical not before one month (art. 121 c.8)");
  assert.match(text, /حداکثر سه بار/, "three attempts (art. 121 c.11)");
  assert.match(text, /دست‌کم دو مانور که یکی‌شان با دنده‌عقب/, "phase 2 (circ. 7456 §7.5)");
  assert.match(text, /از آموزشگاهت بپرس/, "the 8-hour rule waits on a directorial decree (DM 294 art. 6), so the guide must not state it as in force");
  for (const section of PRACTICAL_GUIDE) {
    assert.ok(section.points.length > 0, `section «${section.id}» is empty`);
    assert.ok(section.sources.length > 0 && section.sources.every((source) => source.url.startsWith("https://")), `section «${section.id}» has no source`);
  }
});

test("the screen shows the drill, every phrase with its audio, and every guide section with its sources", () => {
  const html = renderPracticalScreen();
  assert.match(html, /id="screen-practical"/);
  assert.match(html, /id="drill-body"/);
  assert.match(html, /App\.startDrill\(\)/);
  for (const phrase of LEARNER_PHRASES) {
    assert.ok(html.includes(`data-it="${phrase.it}" data-audio="${audioPath(phrase.it)}"`), `no recorded audio button for «${phrase.it}»`);
  }
  for (const section of PRACTICAL_GUIDE) {
    assert.ok(html.includes(`id="guide-${section.id}"`), `guide section «${section.id}» missing`);
    for (const source of section.sources) assert.ok(html.includes(source.url), `source ${source.url} missing`);
  }
  assert.match(html, /<bdi dir="ltr" lang="it">foglio rosa<\/bdi>/, "Italian inside Persian keeps its direction");
  assert.doesNotMatch(html, /&<bdi/, "an HTML entity was split by the direction wrapper");
});

test("Back from the practical screen returns to the chapters", () => {
  const App: Record<string, any> = {};
  vm.runInNewContext(readFileSync("public/js/navigation.js", "utf8"), { window: { App } });
  // Objects from the vm context have its own prototypes; compare the plain values.
  assert.deepEqual({ ...App.resolveBackNavigation("practical", {}) }, { kind: "screen", target: "topics" });
});

/** Runs public/js/practical.js against a stub DOM and API; returns the drill box and the calls made. */
function loadDrill(round: ReturnType<typeof practicalRound>, savedTerms: string[] = []) {
  const box = { innerHTML: "" };
  const spoken: string[] = [];
  const posts: Array<{ path: string; body: unknown }> = [];
  const App: Record<string, any> = {
    escapeHtml: (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"),
    speakItalian: (text: string) => spoken.push(`voice:${text}`),
    toast: () => {},
  };
  // Records each clip played; a `failing` source rejects play() with the mapped error name.
  const failing = new Map<string, string>();
  class Audio {
    constructor(public src: string) {}
    play() {
      spoken.push(this.src);
      return failing.has(this.src) ? Promise.reject({ name: failing.get(this.src) }) : Promise.resolve();
    }
    pause() {}
  }
  const api = (method: string, path: string, body?: unknown) => {
    if (method === "GET") return Promise.resolve({ items: round, savedTerms });
    posts.push({ path, body });
    return Promise.resolve({});
  };
  vm.runInNewContext(readFileSync("public/js/practical.js", "utf8"), {
    App, api, Audio, state: {}, window: {},
    document: { getElementById: (id: string) => (id === "drill-body" ? box : null) },
  });
  return { App, box, spoken, posts, failing };
}

test("a clip that cannot load falls back to the device voice; a blocked autoplay does not", async () => {
  const { App, spoken, failing } = loadDrill([]);
  failing.set("/audio/practical/missing.mp3", "NotSupportedError");
  failing.set("/audio/practical/blocked.mp3", "NotAllowedError");
  App.playItalianClip("/audio/practical/missing.mp3", "Rallenti.");
  App.playItalianClip("/audio/practical/blocked.mp3", "Si fermi qui.");
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(spoken, ["/audio/practical/missing.mp3", "/audio/practical/blocked.mp3", "voice:Rallenti."]);
});

test("the drill plays the command, hides its text until answered, then shows it with the verdict", async () => {
  const round = practicalRound(COMMAND_SETS, 2, seeded(3));
  const { App, box, spoken } = loadDrill(round);
  await App.startDrill();
  assert.deepEqual(spoken, [round[0].audio], "the first command's recording is played on start");
  assert.equal((box.innerHTML.match(/class="drill-choice"/g) ?? []).length, CHOICE_COUNT);
  assert.ok(!box.innerHTML.includes(App.escapeHtml(round[0].it)), "the Italian text is visible before the answer");

  App.pickDrill(round[0].choices.indexOf(round[0].fa));
  assert.ok(box.innerHTML.includes(App.escapeHtml(round[0].it)), "the Italian text is hidden after the answer");
  assert.match(box.innerHTML, /درست فهمیدی/);
  App.pickDrill(0);
  assert.equal((box.innerHTML.match(/is-right/g) ?? []).length, 1, "a second tap changed the answer");

  App.nextDrill();
  assert.deepEqual(spoken, [round[0].audio, round[1].audio], "the next command's recording is played");
  App.pickDrill(round[1].choices.findIndex((choice) => choice !== round[1].fa));
  assert.match(box.innerHTML, /معنایش این بود/);
  App.nextDrill();
  assert.match(box.innerHTML, /۱ از ۲/, "summary score");
  assert.ok(box.innerHTML.includes(App.escapeHtml(round[1].it)), "the missed command is listed");
  assert.ok(!box.innerHTML.includes(App.escapeHtml(round[0].it)), "a command answered right is listed as missed");
});

test("a missed command saves to the word list once, and an already saved one cannot be saved again", async () => {
  const round = practicalRound(COMMAND_SETS, 2, seeded(5));
  const { App, box, posts } = loadDrill(round, [round[1].it]);
  await App.startDrill();
  for (let i = 0; i < round.length; i++) {
    App.pickDrill(round[i].choices.findIndex((choice) => choice !== round[i].fa));
    App.nextDrill();
  }
  assert.equal((box.innerHTML.match(/term-save is-saved" disabled/g) ?? []).length, 1, "the saved command is not marked");
  const btn = { disabled: false, innerHTML: "", classList: { add() {} } };
  await App.saveDrillItem(0, btn);
  await App.saveDrillItem(0, btn);
  assert.deepEqual(JSON.parse(JSON.stringify(posts)), [{ path: "/vocab", body: JSON.parse(JSON.stringify({ termIt: round[0].it, termFa: round[0].fa, note: round[0].note })) }]);
});

test("GET /api/learn/practical returns a round and only this learner's saved commands", async () => {
  const BOT_TOKEN = "123456:practical-test";
  const { db, raw } = createSqliteD1();
  const user = raw.prepare(`INSERT INTO users (id, telegram_user_id, first_name, is_approved) VALUES (?, ?, ?, 1)`);
  user.run(1, 7101, "A");
  user.run(2, 7102, "B");
  const vocab = raw.prepare(`INSERT INTO vocab_items (user_id, term_it, term_fa) VALUES (?, ?, ?)`);
  vocab.run(1, "Prosegua dritto.", "مستقیم ادامه بده.");
  vocab.run(1, "la frizione", "کلاچ");
  vocab.run(2, "Rallenti.", "سرعتت را کم کن.");
  const env = {
    DB: db,
    TELEGRAM_BOT_TOKEN: BOT_TOKEN,
    ALLOWED_TELEGRAM_USER_IDS: "1",
    PRIMARY_ADMIN_TELEGRAM_USER_ID: "1",
    LOG_CHANNEL_ID: "-100",
  } as AppEnv;
  const ctx = { waitUntil() {}, passThroughOnException() {}, props: {} } as unknown as ExecutionContext;
  const get = async (telegramId: number | null) => {
    const headers: Record<string, string> = telegramId === null ? {} : { "X-Telegram-InitData": signedInitData(BOT_TOKEN, telegramId) };
    const response = await worker.fetch(new Request("https://example.test/api/learn/practical", { headers }), env, ctx);
    return { status: response.status, body: (await response.json()) as Record<string, any> };
  };

  assert.equal((await get(null)).status, 401);
  const a = await get(7101);
  assert.equal(a.status, 200);
  assert.equal(a.body.items.length, ROUND_SIZE);
  assert.deepEqual(a.body.savedTerms, ["Prosegua dritto."]);
  assert.deepEqual((await get(7102)).body.savedTerms, ["Rallenti."]);
});
