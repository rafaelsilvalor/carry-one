import type { EndedClimb } from '../../core/engine/climb';
import type { ClimbResult } from '../../core/engine/climbResult';
import { describePrompt, type Message, type SkillTag } from '../../core/engine/question';
import type { MessageKey } from '../i18n/translator';
import type { ScreenText } from '../screenText';

/**
 * A press this early on the result was meant for the run: someone in a hurry to skip the last
 * feedback presses Enter, or taps OK, just as the screen changes.
 */
export const ignorePressMs = 600;

/** Does not compile while a level has no name in locales/. */
export function skillName(skillTag: SkillTag): MessageKey {
  return `skill.${skillTag}`;
}

export interface Performance {
  /** Rounded down, so 89.6% does not read as the 90% that gives a bonus. */
  percent: number;
  seconds: number;
  weakPoint: { name: MessageKey; example: Message };
}

/** `null` without answers: there is nothing to say about the run. */
export function performanceOf({ result, answers }: EndedClimb): Performance | null {
  const { hits, mistakes, medianMs, weakPoint } = result;
  if (medianMs === null || weakPoint === null) return null;
  const inWeakPoint = answers.filter(({ question }) => question.skillTag === weakPoint);
  // A question the person missed says more than one they got right. Without any, the slowest.
  const [example] = inWeakPoint.toSorted(
    (a, b) =>
      Number(a.attempt.isCorrect) - Number(b.attempt.isCorrect) || b.attempt.latencyMs - a.attempt.latencyMs,
  );
  if (example === undefined) return null;
  return {
    percent: Math.floor((hits * 100) / (hits + mistakes)),
    seconds: Math.round(medianMs / 100) / 10,
    weakPoint: { name: skillName(weakPoint), example: describePrompt(example.question.prompt) },
  };
}

export interface Standing {
  /** Only when it beats an earlier record. The first one has nothing to beat. */
  isNewRecord: boolean;
  texts: ScreenText[];
}

/** `record` is the highest total before this run, or `null` when there was none. */
export function standingOf({ countsForRecord, total }: ClimbResult, record: number | null): Standing {
  const quiet = (...texts: ScreenText[]): Standing => ({ isNewRecord: false, texts });
  if (!countsForRecord) return quiet({ key: 'result.leftRecord' });
  if (record === null) return total > 0 ? quiet({ key: 'result.firstRecord' }) : quiet();
  if (total < record) return quiet({ key: 'result.belowRecord', values: { record, missing: record - total } });
  if (total === record) return quiet({ key: 'result.tiedRecord', values: { record } });
  return {
    isNewRecord: true,
    texts: [{ key: 'result.newRecord' }, { key: 'result.previousRecord', values: { record } }],
  };
}
