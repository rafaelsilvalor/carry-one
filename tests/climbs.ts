import { answer, startClimb, type Answer, type Climb } from '../src/core/engine/climb';
import type { ClimbScenario } from '../src/core/scenario/loadScenario';

const calm = { latencyMs: 3000, firstKeyMs: 1000, inputSource: 'physical_keyboard' } as const;

export function type(run: Climb, typed: string, times: Partial<Answer> = {}): Climb {
  return answer(run, { ...calm, ...times, typed });
}

export function hit(run: Climb, latencyMs: number = calm.latencyMs): Climb {
  return type(run, String(shown(run).answerSpec.value), { latencyMs });
}

export function miss(run: Climb, latencyMs: number = calm.latencyMs): Climb {
  return type(run, String(shown(run).answerSpec.value + 1), { latencyMs });
}

export function shown(run: Climb) {
  if (run.state === 'ended') throw new Error('The run has ended');
  return run.question;
}

/** Plays a whole run. `isHit` receives how many answers were given before. */
export function play(scenario: ClimbScenario, seed: string, isHit: (answered: number) => boolean): Climb {
  let run = startClimb(scenario, seed);
  while (run.state === 'playing') run = isHit(run.answers.length) ? hit(run) : miss(run);
  return run;
}
