import { startClimb } from '../src/core/engine/climb';
import { answerTraining, startTraining, type Training } from '../src/core/engine/training';
import { levelOf, startOfTrack, type TrainingProgress } from '../src/core/engine/trainingProgress';
import { createRandom } from '../src/core/engine/random';
import type { StoredRun } from '../src/storage/runFormat';
import { writeFile } from '../src/storage/historyFile';
import { trainingEntry } from '../src/storage/training';
import addSub from '../scenarios/climb-add-sub.json' with { type: 'json' };
import { hit, miss } from '../tests/climbs';
import { load } from '../tests/scenarios';
import { scenario, today } from './trainingGame';

const dayMs = 86_400_000;

/** An invented person who trained every two days for eleven weeks, always a little faster, and played some Climbs. */
export function threeMonths(): { file: { name: string; mimeType: string; buffer: Buffer }; mastered: readonly string[] } {
  const random = createRandom('three months');
  const training = [];
  let progress: TrainingProgress = startOfTrack(scenario);
  for (let day = today - 77; day < today; day += 2) {
    const age = (day - today + 77) / 77;
    let run: Training = startTraining(scenario, { seed: `day-${day}`, today: day, progress });
    for (let i = 0; i < 45 && run.state === 'playing'; i++) {
      const { refMs } = levelOf(scenario, run.question.skillTag);
      const isRight = random.int(1, 100) <= 93;
      const typed = String(run.question.answerSpec.value + (isRight ? 0 : 1));
      const latencyMs = Math.round(refMs * (1.1 - 0.4 * age) * (random.int(70, 130) / 100));
      run = answerTraining(run, { typed, latencyMs, firstKeyMs: 400, inputSource: 'physical_keyboard', elapsedMs: 0 });
    }
    progress = run.progress;
    const entry = trainingEntry(run, day * dayMs + dayMs / 3);
    if (entry !== null) training.push(entry);
  }
  const climb = load([addSub]);
  const runs = Array.from({ length: 12 }, (_, i): StoredRun => {
    let run = startClimb(climb, `climb-${i}`);
    const hits = 6 + ((i * 7) % 11) + i;
    while (run.state === 'playing') run = run.answers.length < hits ? hit(run, 5200 - 220 * i) : miss(run);
    const day = today - 66 + 6 * i;
    return { id: `climb-${i}`, endedAt: day * dayMs + dayMs / 2, day, result: run.result, answers: run.answers };
  });
  const buffer = Buffer.from(writeFile({ runs, sprints: [], training }));
  return { file: { name: 'three-months.carryone.json', mimeType: 'application/json', buffer }, mastered: progress.mastered };
}
