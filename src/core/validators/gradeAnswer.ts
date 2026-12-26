import type { Question } from '../engine/question';
import type { Grade } from '../telemetry/attempt';
import { checkAnswer } from './checkAnswer';
import { findErrorType } from './errorType';

/** What an attempt records about right and wrong. `null` means nothing was typed, so there is no attempt. */
export function gradeAnswer(question: Question, typed: string): Grade | null {
  switch (checkAnswer(question.answerSpec, typed)) {
    case 'no_answer':
      return null;
    case 'correct':
      return { isCorrect: true, errorType: null };
    case 'wrong':
      return { isCorrect: false, errorType: findErrorType(question, typed) };
  }
}
