import type { SkillTag } from '../engine/question';
import type { Tool } from '../engine/tools';

export type ErrorType =
  | 'missed_carry'
  | 'missed_borrow'
  | 'neighbor_product'
  | 'missed_step'
  | 'flipped_sign'
  | 'off_by_one'
  | 'off_by_ten'
  | 'swapped_digits'
  | 'unknown';

interface AnsweredQuestion {
  skillTag: SkillTag;
  /** From the question appearing to Enter. */
  latencyMs: number;
  /** From the question appearing to the first key. */
  firstKeyMs: number;
  /** Exactly as typed, leading zeros included. */
  typed: string;
  inputSource: InputSource;
}

/** Only a wrong answer has an `errorType`. */
export type Grade = { isCorrect: true; errorType: null } | { isCorrect: false; errorType: ErrorType };

/** One answered question. */
export type Attempt = AnsweredQuestion & Grade;

/** A number that the person left on the screen on the way to the answer. Nobody says whether it is right. */
export interface KeptNumber {
  value: number;
  /** The one in use at that moment. */
  tool: Tool;
}

/** Only the Training lets the person keep numbers. */
export type TrainingAttempt = Attempt & {
  /** Every one, in the order it was kept, also those taken off later. Missing in a direct answer. */
  kept?: readonly KeptNumber[] | undefined;
};

/** What the person answered with. Each way of a pad has its own, because one is much faster than the other. */
export const inputSources = ['physical_keyboard', 'on_screen_keypad', 'gamepad_digits', 'gamepad_soroban'] as const;
export type InputSource = (typeof inputSources)[number];

/** Whether the person went straight to the answer. Only then it says what the person masters: docs/adr/0034. */
export function isDirect({ kept = [] }: Pick<TrainingAttempt, 'kept'>): boolean {
  return kept.length === 0;
}
