import { useState, type CSSProperties } from 'react';
import type { LevelEvolution } from '../../core/telemetry/evolution';
import { useI18n } from '../i18n/useI18n';
import type { ScreenText } from '../screenText';
import { secondsOf } from '../training/trainingView';
import { chartOf, missingText, weekText, type Chart, type Metric } from './evolutionView';

const views = ['time', 'accuracy', 'table'] as const;

/** How a level went, week by week: a line for the time, another for the accuracy, or both in a table. */
export function LevelWeeks({ level }: { level: LevelEvolution }) {
  const { text, number } = useI18n();
  const [view, setView] = useState<(typeof views)[number]>('time');
  const say = ({ key, values }: ScreenText) => text(key, values);
  const seconds = (ms: number | null) => (ms === null ? null : text('result.seconds', { seconds: secondsOf(ms) }));
  const percent = (value: number | null) => (value === null ? null : text('result.percent', { percent: value }));
  const played = level.weeks.flatMap((week, index) => (week.answers === 0 ? [] : [{ ...week, index }])).reverse();
  if (played.length === 0) return <p className="prose">{say(missingText(level, 'time'))}</p>;
  const metric: Metric = view === 'accuracy' ? 'accuracy' : 'time';
  const chart = chartOf(level, metric);
  // The week goes with a number that is not of now.
  const { measuredIn } = level;
  const isOld = measuredIn !== null && measuredIn < level.weeks.length - 1;
  const facts = [
    { name: 'result.typicalTime', value: seconds(level.typicalMs), isOld },
    { name: 'evolution.target', value: seconds(level.targetMs), isOld: false },
    { name: 'result.accuracy', value: percent(level.percent), isOld },
  ] as const;

  return (
    <>
      <dl className="evolution-facts">
        {facts.map(({ name, value, isOld: hasWeek }) =>
          value === null ? null : (
            <div key={name}>
              <dt>
                {text(name)}
                {hasWeek && measuredIn !== null ? ` (${say(weekText(measuredIn, level.weeks))})` : null}
              </dt>
              <dd>{value}</dd>
            </div>
          ),
        )}
      </dl>
      <div className="evolution-views" role="group" aria-label={text('evolution.weeks')}>
        {views.map((name) => (
          <button key={name} type="button" aria-pressed={view === name} onClick={() => setView(name)}>
            {text(`evolution.view.${name}`)}
          </button>
        ))}
      </div>
      {view === 'table' ? (
        // Long, it scrolls by itself: the keyboard has to reach it.
        <div className="evolution-table" tabIndex={0} role="region" aria-label={text('evolution.weeks')}>
          <table>
            <thead>
              <tr>
                {(['evolution.week', 'result.typicalTime', 'result.accuracy', 'evolution.answers'] as const).map((key) => (
                  <th key={key} scope="col">
                    {text(key)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {played.map(({ index, answers, typicalMs, percent: right }) => (
                <tr key={index}>
                  <th scope="row">{say(weekText(index, level.weeks))}</th>
                  <td>{seconds(typicalMs) ?? text('evolution.few')}</td>
                  <td>{percent(right) ?? text('evolution.few')}</td>
                  <td>{number(answers)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : chart === null ? (
        <p className="prose">{say(missingText(level, metric))}</p>
      ) : (
        <WeekChart chart={chart} metric={metric} weeks={level.weeks} />
      )}
    </>
  );
}

/** One line on one scale from zero. The texts are of the page, so they keep their size in any width. */
function WeekChart({ chart, metric, weeks }: { chart: Chart; metric: Metric; weeks: LevelEvolution['weeks'] }) {
  const { text } = useI18n();
  const { points, max, target } = chart;
  const write = (value: number) =>
    metric === 'time'
      ? text('result.seconds', { seconds: Math.round(value * 10) / 10 })
      : text('result.percent', { percent: Math.round(value) });
  const when = (week: number) => {
    const { key, values } = weekText(week, weeks);
    return text(key, values);
  };
  const at = (value: number) => `${value * 100}%`;
  const [first, last] = [points[0], points.at(-1)];
  if (first === undefined || last === undefined) return null;
  const label = `${text(`evolution.view.${metric}`)}. ${points.map(({ week, value }) => `${when(week)}: ${write(value)}`).join('; ')}.`;
  return (
    <div className="evolution-chart" role="img" aria-label={label}>
      <div className="evolution-plot">
        {[0, 0.5, 1].map((height) => (
          <span key={height} className="evolution-line" style={{ bottom: at(height) }}>
            <span>{write(max * height)}</span>
          </span>
        ))}
        {target === null ? null : (
          <span className="evolution-line" data-target="" style={{ bottom: at(target) }}>
            <span>{text('evolution.targetShort')}</span>
          </span>
        )}
        <svg viewBox="0 0 1 1" preserveAspectRatio="none">
          <path d={points.map(({ x, y }, i) => `${i === 0 ? 'M' : 'L'}${x} ${1 - y}`).join('')} vectorEffect="non-scaling-stroke" />
        </svg>
        {points.map(({ week, value, x, y }) => (
          // As tall as the chart, so a mouse finds the week without aiming at the dot.
          <span key={week} className="evolution-week" style={{ left: at(x), '--y': at(y) } as CSSProperties}>
            <i />
            <span className="evolution-tip" data-side={x > 0.6 ? 'left' : x < 0.4 ? 'right' : undefined}>
              {when(week)}: {write(value)}
            </span>
          </span>
        ))}
      </div>
      <p className="evolution-ends">
        <span>{when(first.week)}</span>
        <span>{when(weeks.length - 1)}</span>
      </p>
    </div>
  );
}
