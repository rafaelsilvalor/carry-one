import {
  answerSprint,
  startSprint,
  type EndedSprint,
  type Sprint,
  type SprintAnswer,
  type SprintInProgress,
} from '../src/core/engine/sprint';
import type { SprintScenario } from '../src/core/scenario/loadScenario';
import { loadSprint } from './scenarios';

/** A Sprint only for tests, so changing the published ones breaks nothing here. */
export const sprintFile = {
  schema: 1,
  id: 'sprint-test',
  version: 1,
  author: 'Rafael',
  name: { en: 'Test' },
  description: { en: 'Two minutes.' },
  difficulty: 1,
  run: 'sprint',
  durationMs: 120_000,
  levels: [
    { skill: 'mul_table_6_9', points: 50, refMs: 4500 },
    { skill: 'div_table', points: 60, refMs: 5000 },
    { skill: 'add_carry_2d', points: 60, refMs: 6000 },
    { skill: 'sub_borrow_2d', points: 80, refMs: 7000 },
  ],
  answersForBonus: 10,
  scoring: {
    speed: { min: 1, max: 1.5, fullAt: 0.5 },
    streak: { every: 5, step: 0.2, max: 2 },
    accuracy: [
      { from: 0.9, bonus: 0.1 },
      { from: 1, bonus: 0.25 },
    ],
  },
};

export const scenario = loadSprint(sprintFile);

export function start(seed = 'seed-1', rules: SprintScenario = scenario): SprintInProgress {
  return startSprint(rules, seed);
}

export function playing(run: Sprint): SprintInProgress {
  if (run.state !== 'playing') throw new Error('The run has ended');
  return run;
}

export function ended(run: Sprint): EndedSprint {
  if (run.state !== 'ended') throw new Error('The run has not ended');
  return run;
}

/** Answers in ten seconds, too slow for a speed bonus, and in the first minute, unless told otherwise. */
export function give(run: Sprint, isHit: boolean, more: Partial<SprintAnswer> = {}): Sprint {
  const typed = String(playing(run).question.answerSpec.value + (isHit ? 0 : 1));
  const calm = { latencyMs: 10_000, firstKeyMs: 500, inputSource: 'physical_keyboard', elapsedMs: 60_000 } as const;
  return answerSprint(run, { typed, ...calm, ...more });
}

/** Gives `count` answers. `isHit` receives how many were given before. */
export function giveMany(run: Sprint, count: number, isHit: (answered: number) => boolean = () => true): SprintInProgress {
  let next = run;
  for (let given = 0; given < count; given += 1) next = give(next, isHit(given));
  return playing(next);
}
