import trainingFile from '../scenarios/training.json';
import { createRandom } from '../src/core/engine/random';
import {
  answerTraining,
  startTraining,
  type EndedTraining,
  type Training,
  type TrainingAnswer,
  type TrainingInProgress,
  type TrainingStart,
} from '../src/core/engine/training';
import { startOfTrack, type TrainingProgress } from '../src/core/engine/trainingProgress';
import type { SkillTag } from '../src/core/engine/question';
import { loadTraining } from './scenarios';

export const scenario = loadTraining(trainingFile);
export const track = scenario.track.map(({ skill }) => skill);
export const today = 100;

/** Someone in the middle of the track, with nothing else known. */
export function at(level: SkillTag, more: Partial<TrainingProgress> = {}): TrainingProgress {
  return { ...startOfTrack(scenario), level, ...more };
}

export function start(progress: TrainingProgress, more: Partial<TrainingStart> = {}): TrainingInProgress {
  return startTraining(scenario, { seed: 'seed-1', today, progress, ...more });
}

export function playing(run: Training): TrainingInProgress {
  if (run.state !== 'playing') throw new Error('The run has ended');
  return run;
}

export function ended(run: Training): EndedTraining {
  if (run.state !== 'ended') throw new Error('The run has not ended');
  return run;
}

/** Answers in one second and in the first minute, unless told otherwise. */
export function give(run: Training, isHit: boolean, more: Partial<TrainingAnswer> = {}): Training {
  const typed = String(playing(run).question.answerSpec.value + (isHit ? 0 : 1));
  const calm = { latencyMs: 1000, firstKeyMs: 500, inputSource: 'physical_keyboard', elapsedMs: 60_000 } as const;
  return answerTraining(run, { typed, ...calm, ...more });
}

type IsHit = (run: TrainingInProgress) => boolean;

/** Gives `count` answers. */
export function giveMany(run: Training, count: number, isHit: IsHit = () => true): TrainingInProgress {
  let next = run;
  for (let given = 0; given < count; given += 1) next = give(next, isHit(playing(next)));
  return playing(next);
}

/** Right this often, from 0 to 100, always the same way for the same seed. */
export function luck(percent: number, seed: string): IsHit {
  const random = createRandom(`luck:${seed}`);
  return () => random.int(1, 100) <= percent;
}
