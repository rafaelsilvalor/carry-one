// The Training part of `npm run simulate`. Each kind of person is a job, and the jobs are shared by
// threads. They share nothing, so the number of threads never changes the numbers.
import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';

/** Copies of the scenario in memory, to compare. None of them is a file. */
const variants = {
  'as it is': {},
  'mix 6, 3, 1': { mix: { weakPoint: 6, recentMistakes: 3, warmUp: 1 } },
  'mix 5, 4, 1': { mix: { weakPoint: 5, recentMistakes: 4, warmUp: 1 } },
  'last 30': { mastery: { window: 30, up: { hitsInTime: 27 }, down: { hitsBelow: 21 } } },
  'falls below 12': { mastery: { down: { hitsBelow: 12 } } },
  'offers 5% less': { mastery: { mastered: { targetTimeCut: 0.05 } } },
};

/** Returns the report. `files` has the content of every scenario file. */
export async function simulateTrainings({ load, files, scenario, people, weeks, seed }) {
  const { trainees, fixedTrainee } = await load('src/core/engine/trainingSimulation.ts');
  const { checkTraining } = await load('src/core/engine/trainingSummary.ts');
  const { rusher, guesser, steady, careful, learner, skipper } = trainees;
  const [at80, at90, at97] = [0.8, 0.9, 0.97].map((accuracy) => fixedTrainee(accuracy));

  const jobs = [];
  const job = (trainee, variant = 'as it is', acceptsOffers = false) => {
    const same = jobs.findIndex((other) => other.trainee === trainee && other.variant === variant && other.acceptsOffers === acceptsOffers);
    return same === -1 ? jobs.push({ trainee, variant, acceptsOffers }) - 1 : same;
  };
  const jobsOf = (list, names) => list.flatMap((trainee) => names.map((variant) => job(trainee, variant)));

  const everyone = jobsOf(Object.values(trainees), ['as it is']);
  const fixed = jobsOf([at80, at90, at97], ['as it is']);
  const slower = [0.7, 0.8, 0.9, 1].map((pace) => job(pace === 0.7 ? at90 : fixedTrainee(0.9, pace)));
  const offers = [guesser, rusher, steady, careful, learner, skipper, at80, at90].flatMap((trainee) => [
    job(trainee),
    job(trainee, 'as it is', true),
    job(trainee, 'offers 5% less', true),
  ]);
  const mixes = jobsOf([at80, at90, steady, learner], ['as it is', 'mix 6, 3, 1', 'mix 5, 4, 1']);
  const moves = jobsOf([guesser, rusher, steady, learner, at80], ['as it is', 'last 30', 'falls below 12']);

  const changed = (variant) => files.map((file) => (file.id === scenario.id ? merge(file, variants[variant]) : file));
  const results = await runAll(
    jobs.map(({ trainee, variant, acceptsOffers }) => ({
      files: changed(variant),
      id: scenario.id,
      trainee,
      options: { people, weeks, seed, acceptsOffers },
    })),
  );
  const rowsOf = (list, cells) => list.map((i) => cells(results[i], jobs[i]));

  const checks = checkTraining({
    learner: results[job(learner)],
    guesser: results[job(guesser)],
    everyone: [...everyone, ...fixed].map((i) => results[i]),
  });
  const days = everyone.filter((i) => ![trainees.instant, guesser].includes(jobs[i].trainee));

  return `${scenario.id}@${scenario.version} ${scenario.fingerprint}, ${people} people of each kind, ${weeks} weeks, seed "${seed}"
Three numbers together are the 10%, 50% and 90% marks. Level 1 is the first of ${scenario.track.length}.

THE PEOPLE. From the first level of the track to the last, before and after much practice.
${table(
  ['person', 'chance of a hit', 'time / reference', 'after practice', '', 'half way at', 'forgets a day', 'trains'],
  Object.values(trainees).map(({ name, accuracy, pace, practice, daysTrained }) => [
    name,
    range(accuracy, percent),
    range(pace, fixed2),
    ...(practice === undefined
      ? ['-', '-', '-', '-']
      : [range(practice.accuracy, percent), range(practice.pace, fixed2), String(practice.halfAt), percent(practice.forgets)]),
    `${percent(daysTrained)} of days`,
  ]),
)}
The "80% at 0.70" kind hits 80% in every level, takes 0.70 of the reference time, and starts at add_carry_2d.

WHERE THEY GET, taking no shorter target time.
${table(
  ['person', 'accuracy', 'last level', 'highest', 'swings a week', 'go around', 'questions'],
  rowsOf([...everyone, ...fixed], (r) => [
    r.name, percent1(r.accuracy), spread(r.finalLevel), spread(r.highestLevel),
    r.swingsPerWeek.toFixed(1), percent(r.goingAround), r.questionsPerSession.toFixed(0),
  ]),
)}
A swing is falling a level and rising again, in the second half of the weeks. Who goes around has at
least one a week and ends at most one level above where that half began.

THE REVIEWS left after each session, and the parts of the session.
${table(
  ['person', 'still due', 'most', 'by week', 'days late when done', 'oldest left', 'current level', 'recent mistakes', 'of which reviews', 'warm-up'],
  rowsOf([...everyone, ...fixed], (r) => [
    r.name, spread(r.dueAfter), String(r.dueAfter.max), r.dueByWeek.join(' '), spread(r.lateness), spread(r.oldestLate),
    percent1(r.asked.weakPoint), percent1(r.asked.recentMistakes), percent1(r.askedFromReviews), percent1(r.asked.warmUp),
  ]),
)}

THE DAY when half of the people had reached each level, or the share who did if fewer.
${table(
  ['level', ...days.map((i) => results[i].name)],
  scenario.track.map(({ skill }, level) => [
    `${String(level + 1).padStart(2)} ${skill}`,
    ...days.map((i) => {
      const { share, medianDay } = results[i].reached[level];
      return medianDay === null ? percent(share) : `day ${medianDay}`;
    }),
  ]),
)}

THE SHORTER TARGET TIME, taken every time or never.
${table(
  ['person', 'offers', 'last level', 'highest', 'target / reference', 'stuck'],
  rowsOf(offers, (r, { variant, acceptsOffers }) => [
    r.name, !acceptsOffers ? 'takes none' : variant === 'as it is' ? 'takes all, 10%' : 'takes all, 5%',
    spread(r.finalLevel), spread(r.highestLevel), spread(r.targetShare, fixed2), percent(r.stuck),
  ]),
)}
Who is stuck ends below a level already reached, and did not rise in the last two weeks.

SLOW BUT RIGHT: 90% right, and slower each time.
${table(
  ['person', 'last level', 'highest', 'stuck'],
  rowsOf(slower, (r) => [r.name, spread(r.finalLevel), spread(r.highestLevel), percent(r.stuck)]),
)}

OTHER MIXES, in a copy of the scenario.
${table(
  ['person', 'rules', 'still due', 'days late when done', 'oldest left', 'of reviews', 'last level'],
  rowsOf(mixes, (r, { variant }) => [
    r.name, variant, spread(r.dueAfter), spread(r.lateness), spread(r.oldestLate), percent1(r.askedFromReviews), spread(r.finalLevel),
  ]),
)}

OTHER WAYS TO RISE AND FALL, in a copy of the scenario. "last 30" rises with 27 and falls below 21.
${table(
  ['person', 'rules', 'swings a week', 'go around', 'last level', 'highest', 'still due'],
  rowsOf(moves, (r, { variant }) => [
    r.name, variant, r.swingsPerWeek.toFixed(1), percent(r.goingAround), spread(r.finalLevel), spread(r.highestLevel), spread(r.dueAfter),
  ]),
)}

These people are invented: they compare rules, and do not show that anyone learns.

${verdict(checks.learnerRises)}  who improves ends above the highest level that who guesses ever sees
${verdict(checks.guesserStays)}  who guesses ends in the first five levels
${verdict(checks.nobodyGoesAround)}  at most 1 in 10 of each kind goes around
${verdict(checks.reviewsKeepUp)}  in 9 of 10 sessions, no review is left more than a week late`;
}

/** Runs the jobs in threads, and returns the results in the order of the jobs. */
function runAll(jobs) {
  const results = [];
  let next = 0;
  const work = () =>
    new Promise((resolve, reject) => {
      const worker = new Worker(new URL('./simulateTrainingWorker.mjs', import.meta.url));
      const give = () => {
        if (next === jobs.length) {
          resolve();
          void worker.terminate();
          return;
        }
        worker.postMessage({ index: next, ...jobs[next] });
        next += 1;
      };
      worker.on('error', reject);
      worker.on('message', ({ index, summary }) => {
        results[index] = summary;
        give();
      });
      give();
    });
  const threads = Math.min(availableParallelism(), jobs.length);
  return Promise.all(Array.from({ length: threads }, work)).then(() => results);
}

/** As in a scenario that inherits: objects merge key by key, and anything else is replaced. */
function merge(file, changes) {
  const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
  return Object.entries(changes).reduce(
    (copy, [key, value]) => ({ ...copy, [key]: isObject(value) && isObject(copy[key]) ? merge(copy[key], value) : value }),
    file,
  );
}

function table(head, body) {
  const rows = [head, ...body];
  const widths = head.map((_, column) => Math.max(...rows.map((row) => row[column].length)));
  return rows
    .map((row) => row.map((cell, i) => (i === 0 ? cell.padEnd(widths[i]) : cell.padStart(widths[i]))).join('  '))
    .join('\n');
}

const percent = (value) => `${Math.round(value * 100)}%`;
const percent1 = (value) => `${(value * 100).toFixed(1)}%`;
const fixed2 = (value) => value.toFixed(2);
const range = ([first, last], format) => `${format(first)} to ${format(last)}`;
const spread = ({ low, median, high }, format = String) => [low, median, high].map(format).join(' / ');
const verdict = (passed) => (passed ? 'PASS' : 'FAIL');
