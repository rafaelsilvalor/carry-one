import { describePrompt, type Message, type SkillTag } from '../../core/engine/question';
import { dueReviews, type QueuedReview } from '../../core/engine/reviews';
import {
  answerTraining,
  leaveTraining,
  startTraining,
  type EndedTraining,
  type Training,
  type TrainingStart,
} from '../../core/engine/training';
import { tools, type Tool } from '../../core/engine/tools';
import { levelOf, type TargetTimeOffer, type TrainingProgress } from '../../core/engine/trainingProgress';
import type { TrainingRules } from '../../core/scenario/format';
import { loadScenario, type TrainingScenario } from '../../core/scenario/loadScenario';
import { isDirect } from '../../core/telemetry/attempt';
import type { MessageKey } from '../i18n/translator';
import { skillName } from '../result/resultView';
import { isPartyStreak, viewOf, type RunKind, type RunView } from '../run/runView';
import type { ScreenText } from '../screenText';

/** `undefined` when the file is missing or refused: the game then goes on without the Training. */
export function loadTraining(files: readonly unknown[]): TrainingScenario | undefined {
  const loaded = loadScenario(files, 'training');
  return loaded.ok && loaded.scenario.run === 'training' ? loaded.scenario : undefined;
}

const trainingKind: RunKind<Training> = {
  answer: answerTraining,
  leave: leaveTraining,
  momentOf(run, { attempt }, before) {
    if (!attempt.isCorrect) return 'miss';
    // A right answer can also complete a fall, which nobody celebrates.
    if (run.moves.length > before.moves.length && run.moves.at(-1)?.direction === 'up') return 'rung';
    return isPartyStreak(run) ? 'streak' : 'hit';
  },
};

/** `chosen` comes in any order. The run starts with the first one of the list on the screen before it. */
export function openTraining(scenario: TrainingScenario, start: TrainingStart, chosen: readonly Tool[] = []): RunView<Training> {
  return viewOf({ ...trainingKind, tools: tools.filter((tool) => chosen.includes(tool)) }, startTraining(scenario, start));
}

/** 1 is the first level of the track. */
export function levelNumber(rules: TrainingRules, skill: SkillTag): number {
  return levelOf(rules, skill).index + 1;
}

/** In seconds, as the screen shows it: the personal time, or the reference one without it. */
export function targetSeconds(rules: TrainingRules, { targetTimes }: TrainingProgress, skill: SkillTag): number {
  return secondsOf(targetTimes[skill] ?? levelOf(rules, skill).refMs);
}

export function secondsOf(ms: number): number {
  return Math.round(ms / 100) / 10;
}

export interface Step {
  level: number;
  way: 'start' | 'up' | 'down';
}

export interface LevelNews {
  name: MessageKey;
  text: ScreenText;
}

export interface ReviewNews {
  name: MessageKey;
  when: ScreenText;
  why: ScreenText;
  /** A question of this run. */
  example: Message | null;
}

export interface TrainingSummary {
  title: ScreenText;
  name: MessageKey;
  /** The levels of this run, one by one. Empty when none changed. */
  path: Step[];
  /** How the run ended, and its numbers. */
  facts: ScreenText[];
  ups: LevelNews[];
  downs: LevelNews[];
  /** Only when no level changed, here or in another tab. */
  still: { title: ScreenText; texts: ScreenText[] } | null;
  /** The levels that this run put in the queue, or moved in it, the next to come back first. */
  reviews: ReviewNews[];
  /** How many more are in the queue. */
  otherReviews: number;
  /** `null` too when the time that holds is already this short. */
  offer: TargetTimeOffer | null;
}

/**
 * The end of a run. `held` is the progress that holds after it, from `loadProgress`: another tab may
 * have changed it meanwhile. `day` is the one on the calendar now, which can be after the day of the run.
 */
export function summaryOfTraining(run: EndedTraining, held: TrainingProgress, day: number): TrainingSummary {
  const { scenario, startedFrom, moves, result } = run;
  const { window, up, down } = scenario.mastery;
  const at = (skill: SkillTag) => levelNumber(scenario, skill);
  const level = at(held.level);
  const isMastered = (skill: SkillTag) => held.mastered.includes(skill);

  const ups = levelsLeft(run, 'up').map(({ from }) => ({
    name: skillName(from),
    text: { key: isMastered(from) ? 'training.mastered' : 'training.passed', values: { hits: up.hitsInTime, window } } as const,
  }));
  const downs = levelsLeft(run, 'down').map(({ from, to }) => ({
    name: skillName(from),
    text: {
      key: level >= at(from) ? 'training.fellAndBack' : isMastered(to) ? 'training.fellToMastered' : 'training.fell',
      values: { hits: down.hitsBelow, window, level: at(to) },
    } as const,
  }));

  const news = reviewNews(run, held);
  const due = dueReviews(held.reviews, day, scenario.reviews);
  const inOrder = [
    ...due.flatMap((skill) => held.reviews.queue.filter(({ skillTag }) => skillTag === skill)),
    ...held.reviews.queue.filter(({ skillTag }) => !due.includes(skillTag)).toSorted((a, b) => a.dueOn - b.dueOn),
  ].filter(({ skillTag }) => scenario.track.some(({ skill }) => skill === skillTag));
  const queued = inOrder.flatMap(({ skillTag, dueOn }) => {
    const why = news.get(skillTag);
    const when = due.includes(skillTag) ? 0 : dueOn - day;
    return why === undefined ? [] : [{ name: skillName(skillTag), when: whenOf(when), why, example: exampleOf(run, skillTag) }];
  });
  const firm = held.reviews.firm
    .filter((skill) => run.progress.reviews.firm.includes(skill) && !startedFrom.reviews.firm.includes(skill))
    .map((skill) => ({
      name: skillName(skill),
      when: { key: 'training.firm' } as const,
      why: { key: 'training.passedLastReview' } as const,
      example: exampleOf(run, skill),
    }));

  const [offered = null] = result.offers;
  const isNews = offered !== null && (held.targetTimes[offered.level] ?? levelOf(scenario, offered.level).refMs) > offered.targetTime;
  const offer = isNews ? offered : null;
  return {
    title: { key: held.level === run.progress.level ? 'training.stoppedAt' : 'training.youAreAt', values: { level } },
    name: skillName(held.level),
    path: moves.length === 0 ? [] : [
      { level: at(startedFrom.level), way: 'start' },
      ...moves.map(({ to, direction }) => ({ level: at(to), way: direction })),
    ],
    facts: factsOf(run),
    ups,
    downs,
    still: moves.length > 0 || held.level !== startedFrom.level ? null : { title: { key: 'training.noChange' }, texts: stillTexts(run, held, offered !== null) },
    reviews: [...queued, ...firm],
    otherReviews: inOrder.length - queued.length,
    offer,
  };
}

/** What the run says of itself, also when the progress cannot be read. */
export function factsOf({ scenario, answers, result }: EndedTraining): ScreenText[] {
  if (answers.length === 0) return [{ key: 'training.noAnswers' }];
  const { outcome, hits, total, bonus } = result;
  const withKept = answers.filter(({ attempt }) => !isDirect(attempt)).length;
  return [
    { key: outcome === 'time' ? 'training.timeOver' : 'training.leftEarly', values: { minutes: scenario.durationMs / 60_000 } },
    { key: 'training.counts', values: { answers: answers.length, hits } },
    ...(withKept === 0 ? [] : [{ key: 'training.kept', values: { count: withKept } } as const]),
    bonus > 0 ? { key: 'training.pointsWithBonus', values: { total, bonus } } : { key: 'training.points', values: { total } },
    { key: 'training.noRecord' },
  ];
}

/** Each level once, however many times the person left it in this direction. */
function levelsLeft({ moves }: EndedTraining, direction: 'up' | 'down') {
  const left = moves.filter((move) => move.direction === direction);
  return left.filter(({ from }, i) => left.findIndex((move) => move.from === from) === i);
}

function stillTexts({ scenario, answers }: EndedTraining, held: TrainingProgress, isOffering: boolean): ScreenText[] {
  if (answers.length === 0) return [];
  const isLast = scenario.track.at(-1)?.skill === held.level;
  return isLast && (isOffering || held.mastered.includes(held.level)) ? [{ key: 'training.lastMastered' }] : [aimOf(scenario, held)];
}

/** What to do in the level of the person, with the time that holds. */
export function aimOf(rules: TrainingRules, progress: TrainingProgress): ScreenText {
  const { track, mastery } = rules;
  const isLast = track.at(-1)?.skill === progress.level;
  return {
    key: isLast ? 'training.toMasterLast' : 'training.toRise',
    values: { hits: mastery.up.hitsInTime, window: mastery.window, seconds: targetSeconds(rules, progress, progress.level) },
  };
}

/**
 * Why each level is in the queue, only for those that this run changed. `held` can also have what
 * another tab did, which is not news of this run.
 */
function reviewNews({ scenario, startedFrom, progress, answers }: EndedTraining, held: TrainingProgress): Map<SkillTag, ScreenText> {
  const news = new Map<SkillTag, ScreenText>();
  const missed = new Set(answers.filter(({ attempt }) => !attempt.isCorrect).map(({ question }) => question.skillTag));
  for (const review of held.reviews.queue) {
    const inQueue = ({ skillTag }: QueuedReview) => skillTag === review.skillTag;
    const before = startedFrom.reviews.queue.find(inQueue);
    const after = progress.reviews.queue.find(inQueue);
    // Another tab took it further or back.
    const isOfThisRun = after !== undefined && after.passed === review.passed;
    const why = missed.has(review.skillTag)
      ? ({ key: 'training.missed' } as const)
      : isOfThisRun
        ? advanceOf(after, before, scenario)
        : null;
    if (why !== null) news.set(review.skillTag, why);
  }
  return news;
}

function advanceOf(now: QueuedReview, before: QueuedReview | undefined, { reviews }: TrainingRules): ScreenText | null {
  if (before === undefined) return null;
  const days = reviews.intervals[now.passed - 1];
  if (now.passed > before.passed && days !== undefined) {
    return days === 1 ? { key: 'training.passedFirstReview' } : { key: 'training.passedReview', values: { days } };
  }
  if (now.passed < before.passed || now.hits <= before.hits) return null;
  return { key: 'training.reviewStarted', values: { hits: now.hits, needed: reviews.hits } };
}

function whenOf(days: number): ScreenText {
  if (days <= 0) return { key: 'training.nextTraining' };
  return days === 1 ? { key: 'training.tomorrow' } : { key: 'training.inDays', values: { days } };
}

/** The last one missed, or the last one of the level. */
function exampleOf({ answers }: EndedTraining, skill: SkillTag): Message | null {
  const inLevel = answers.filter(({ question }) => question.skillTag === skill);
  const example = inLevel.findLast(({ attempt }) => !attempt.isCorrect) ?? inLevel.at(-1);
  return example === undefined ? null : describePrompt(example.question.prompt);
}
