/**
 * src/lib/practical-drill.ts
 * One round of the examiner-command drill (features.md §55): a random handful of commands,
 * each with its Persian meaning hidden among the meanings of other commands from the SAME
 * set, so the learner has to tell «destra» from «sinistra», not a turn from a parking order.
 * Pure; the random source is injectable so tests can pin it.
 */
import { audioPath, type CommandSet } from "../content/practical.js";

export const ROUND_SIZE = 10;
export const CHOICE_COUNT = 4;

export interface DrillItem {
  it: string;
  fa: string;
  note?: string;
  set: string;
  /** Recorded Italian audio, served from public/ (see audioPath). */
  audio: string;
  /** CHOICE_COUNT Persian meanings, shuffled; exactly one equals `fa`. */
  choices: string[];
}

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function practicalRound(sets: readonly CommandSet[], size = ROUND_SIZE, random: () => number = Math.random): DrillItem[] {
  const pool = sets.flatMap((set) => set.commands.map((command) => ({ command, set })));
  return shuffle(pool, random).slice(0, size).map(({ command, set }) => {
    const wrong = shuffle(set.commands.filter((other) => other !== command), random)
      .slice(0, CHOICE_COUNT - 1)
      .map((other) => other.fa);
    return {
      it: command.it,
      fa: command.fa,
      ...(command.note ? { note: command.note } : {}),
      set: set.id,
      audio: audioPath(command.it),
      choices: shuffle([command.fa, ...wrong], random),
    };
  });
}
