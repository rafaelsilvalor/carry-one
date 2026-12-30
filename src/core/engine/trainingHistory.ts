import type { TrainingRules } from '../scenario/format';
import { isDirect, type Attempt, type TrainingAttempt } from '../telemetry/attempt';
import type { LevelAnswer } from './mastery';
import type { SkillTag } from './question';
import { noReviews, recordAnswer } from './reviews';
import { startOfTrack, type LevelMove, type TargetTimeOffer, type TrainingProgress } from './trainingProgress';

interface Past<Answer> {
  /** Different in every run. It only decides which of two runs with the same `order` comes first. */
  id: string;
  /** Grows from a run to the ones made after it was known. The clock of a device can go back, so its end is not enough. */
  order: number;
  /** When the run started, counted as in `Reviews`. */
  day: number;
  /** The oldest first. */
  answers: readonly { attempt: Answer }[];
}

/** Of a run that is not the Training, only the mistakes matter here. */
export interface PastClimb extends Past<Pick<Attempt, 'skillTag' | 'isCorrect'>> {
  kind: 'climb';
}

export interface PastSprint extends Past<Pick<Attempt, 'skillTag' | 'isCorrect'>> {
  kind: 'sprint';
}

export interface PastPlacement extends Past<Pick<Attempt, 'skillTag' | 'isCorrect'>> {
  kind: 'placement';
  /** Where the Training starts. */
  level: SkillTag;
  /** Of the levels that the person passed. */
  targetTimes: TrainingProgress['targetTimes'];
}

export interface PastTraining extends Past<Pick<TrainingAttempt, 'skillTag' | 'kept'> & LevelAnswer> {
  kind: 'training';
  before: Pick<TrainingProgress, 'level' | 'mastered'>;
  after: Pick<TrainingProgress, 'level' | 'mastered' | 'counting'>;
  moves: readonly LevelMove[];
  /** As in `TrainingResult`. */
  offers: readonly TargetTimeOffer[];
}

export type PastRun = PastClimb | PastSprint | PastPlacement | PastTraining;

/** Everything the person did, on any device. The order of the lists does not matter. */
export interface TrainingHistory {
  runs: readonly PastRun[];
  /** Only the accepted ones. */
  offers: readonly TargetTimeOffer[];
}

/**
 * What the Training knows after this history. With the runs of one device, it is the progress that the
 * last one ended with. With the runs of more, it joins them as docs/adr/0020 says. It never fails: a
 * level that left the track does not hold the person.
 */
export function progressFrom(rules: TrainingRules, { runs, offers }: TrainingHistory): TrainingProgress {
  const targetTimes: Partial<Record<SkillTag, number>> = {};
  const mastered = new Set<SkillTag>();
  let place: Place = { index: beforeTrack, counting: [] };
  let reviews = noReviews;

  for (const run of runs.toSorted(byOrder)) {
    const context = { today: run.day, inTraining: run.kind === 'training', rules: rules.reviews };
    for (const { attempt } of run.answers) reviews = recordAnswer(reviews, attempt, context);
    if (run.kind === 'climb' || run.kind === 'sprint') continue;
    place = placeAfter(rules, place, run);
    if (run.kind === 'placement') {
      for (const [level, time] of timesOf(run)) shorten(targetTimes, level, time);
      continue;
    }
    // Only what the run found out: the device may not have known what another one did.
    for (const level of run.before.mastered) if (!run.after.mastered.includes(level)) mastered.delete(level);
    for (const level of run.after.mastered) if (!run.before.mastered.includes(level)) mastered.add(level);
    for (const level of measuredMastered(rules, run)) mastered.add(level);
  }
  for (const { level, targetTime } of offers) shorten(targetTimes, level, targetTime);

  const start = startOfTrack(rules);
  const { index, counting } = place;
  return { level: rules.track[index]?.skill ?? start.level, counting, targetTimes, mastered: [...mastered], reviews };
}

/**
 * The levels that the run measured and left mastered, even those that were already so when it started:
 * another device may have said the opposite in between.
 */
function measuredMastered({ mastery }: TrainingRules, { after, moves, answers, offers }: PastTraining): SkillTag[] {
  const left = moves.filter(({ direction }) => direction === 'up').map(({ from }) => from);
  // A move empties the count, so a full one was measured here if the run has any answer that counts for the level.
  const isFull = after.counting.length >= mastery.window && answers.some(({ attempt }) => attempt.skillTag === after.level && isDirect(attempt));
  const measured = isFull ? [...left, after.level] : left;
  // Runs of training@1 have offers for any level.
  return [...measured.filter((level) => after.mastered.includes(level)), ...offers.map(({ level }) => level)];
}

interface Place {
  /** In the track. */
  index: number;
  counting: readonly LevelAnswer[];
}

const beforeTrack = -1;

/**
 * Follows the person up and down. A run that started behind the place comes from a device that did not
 * know it, and only moves it forward.
 */
function placeAfter(rules: TrainingRules, place: Place, run: PastTraining | PastPlacement): Place {
  const found = run.kind === 'training' ? pathOf(rules, run) : placedBy(rules, run);
  if (found === null) return place;
  const { from, to, counting } = found;
  const isBehind = from < place.index;
  if (isBehind && to < place.index) return place;
  // The answers in the same level add up, unless the person left it and came back.
  const isSameLevel = to === place.index && (isBehind || (run.kind === 'training' && run.moves.length === 0));
  const own = isSameLevel && !isBehind ? answersIn(rules.track[to]?.skill, run) : counting;
  const all = isSameLevel ? [...place.counting, ...own] : own;
  return { index: to, counting: all.slice(-rules.mastery.window) };
}

interface Path {
  from: number;
  to: number;
  /** Of the level where it ended. */
  counting: readonly LevelAnswer[];
}

/** `null` when the track has neither the level where the run started nor the one where it ended. */
function pathOf({ track }: TrainingRules, { before, after }: PastTraining): Path | null {
  const from = track.findIndex(({ skill }) => skill === before.level);
  const to = track.findIndex(({ skill }) => skill === after.level);
  if (to !== -1) return { from: from === -1 ? to : from, to, counting: after.counting };
  return from === -1 ? null : { from, to: from, counting: [] };
}

function placedBy({ track }: TrainingRules, run: PastPlacement): Path | null {
  const stopped = track.findIndex(({ skill }) => skill === run.level);
  const to = stopped === -1 ? track.findLastIndex(({ skill }) => run.targetTimes[skill] !== undefined) : stopped;
  return to === -1 ? null : { from: beforeTrack, to, counting: [] };
}

/** Only the ones that count for the mastery. */
function answersIn(level: SkillTag | undefined, run: PastTraining | PastPlacement): LevelAnswer[] {
  if (run.kind === 'placement') return [];
  return run.answers
    .filter(({ attempt }) => attempt.skillTag === level && isDirect(attempt))
    .map(({ attempt: { isCorrect, latencyMs } }) => ({ isCorrect, latencyMs }));
}

function timesOf({ targetTimes }: PastPlacement): [SkillTag, number][] {
  return Object.entries(targetTimes) as [SkillTag, number][];
}

/** The rules only ever shorten a target time, so the shortest is the latest, whatever the clocks say. */
function shorten(times: Partial<Record<SkillTag, number>>, level: SkillTag, time: number): void {
  times[level] = Math.min(times[level] ?? time, time);
}

function byOrder(a: PastRun, b: PastRun): number {
  return a.order - b.order || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}
