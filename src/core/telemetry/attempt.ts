import type { SkillTag } from '../engine/question';

export type ErrorType =
  | 'missed_carry'
  | 'missed_borrow'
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
  inputSource: 'physical_keyboard' | 'on_screen_keypad';
}

/** One answered question. Only a wrong answer has an `errorType`. */
export type Attempt = AnsweredQuestion &
  ({ isCorrect: true; errorType: null } | { isCorrect: false; errorType: ErrorType });
