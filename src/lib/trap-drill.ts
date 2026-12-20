/**
 * src/lib/trap-drill.ts
 * The trap drill («تله‌های کلمه‌ای», features.md §54). Every lesson `trap` step pairs
 * a VERO and a FALSO bank statement that share a tempting word (§21.2). The drill
 * asks one statement of a pair, then shows its twin with the opposite answer.
 * Pure: src/api/learn.ts serves rounds from it, tests/trap-drill.test.ts checks it.
 */

import type { Chapter, Statement } from "../content/lessons.js";

export const TRAP_ROUND_SIZE = 10;

export interface TrapDrillItem extends Statement {
  /** The other statement of the same trap step: same word, opposite answer. */
  twin: Statement;
  trap: {
    title: string;
    takeaway: string;
    rule?: string;
    lessonId: string;
    lessonTitleFa: string;
    /** Index into Lesson.steps of the trap step, for "open the lesson here". */
    step: number;
    chapterNumbers: number[];
  };
}

/**
 * One entry per trap step, holding both ways to ask it. A step that is not one
 * VERO + one FALSO is skipped (the test pins that none is), and a pair that
 * touches a retired question is left out whole, twin included (§51).
 */
export function buildTrapPool(chapters: Chapter[], retired: ReadonlySet<string>): TrapDrillItem[][] {
  const pairs: TrapDrillItem[][] = [];
  for (const chapter of chapters) {
    for (const lesson of chapter.lessons) {
      lesson.steps.forEach((step, index) => {
        if (step.kind !== "trap" || step.examples.length !== 2) return;
        const [a, b] = step.examples;
        if (a.answer === b.answer || retired.has(a.sourceId) || retired.has(b.sourceId)) return;
        const trap = {
          title: step.title,
          takeaway: step.takeaway,
          rule: step.rule,
          lessonId: lesson.id,
          lessonTitleFa: lesson.titleFa,
          step: index,
          chapterNumbers: chapter.numbers,
        };
        pairs.push([{ ...a, twin: b, trap }, { ...b, twin: a, trap }]);
      });
    }
  }
  return pairs;
}

/** `size` statements from `size` different pairs, so a twin shown as feedback is never asked later in the round. */
export function trapRound(
  pool: TrapDrillItem[][],
  size = TRAP_ROUND_SIZE,
  random: () => number = Math.random
): TrapDrillItem[] {
  const order = pool.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order.slice(0, size).map((i) => pool[i][random() < 0.5 ? 0 : 1]);
}
