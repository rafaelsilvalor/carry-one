import { useId, useState } from 'react';
import type { ClimbScenario, SprintScenario } from '../../core/scenario/loadScenario';
import type { RunRecords } from '../../core/telemetry/records';
import { useI18n } from '../i18n/useI18n';

interface Props {
  runs: readonly (ClimbScenario | SprintScenario)[];
  /** One for each run, in the same order. */
  records: readonly RunRecords[];
}

/** The points, apart from the levels: they measure a run, and never say that a level is mastered (docs/adr/0003). */
export function Records({ runs, records }: Props) {
  const { text, pick, number } = useI18n();
  const id = useId();
  const [chosen, setChosen] = useState(0);
  const { record = null, last = [] } = records[chosen] ?? {};
  const nameOf = (run: Props['runs'][number]) => (run.run === 'sprint' ? `${text('sprint.title')}: ${pick(run.name)}` : pick(run.name));
  const chosenRun = runs[chosen];
  // The first of the newest, if two runs have the same total.
  const best = record === null ? -1 : last.lastIndexOf(record);
  return (
    <>
      <div className="evolution-detail">
        <div className="evolution-runs" role="radiogroup" aria-label={text('evolution.records')}>
          {runs.map((run, index) => (
            <label key={run.id} className="evolution-run">
              <input type="radio" name={id} checked={index === chosen} onChange={() => setChosen(index)} />
              <span className="evolution-name">{nameOf(run)}</span>{' '}
              <span>{typeof records[index]?.record === 'number' ? number(records[index].record) : text('start.noRecord')}</span>
            </label>
          ))}
        </div>
        <p className="prose">{text('evolution.pointsAbout')}</p>
      </div>
      <section className="evolution-last" aria-labelledby={`${id}-last`}>
        <h2 id={`${id}-last`}>{text('evolution.lastRuns')}</h2>
        {chosenRun === undefined ? null : <p>{nameOf(chosenRun)}</p>}
        {last.length === 0 ? (
          <p className="prose">{text('evolution.noRuns')}</p>
        ) : (
          <>
            <ol>
              {last
                .map((total, index) => (
                  <li key={index} data-best={index === best ? '' : undefined}>
                    <i style={{ inlineSize: `${(100 * total) / Math.max(1, ...last)}%` }} />
                    <span>
                      {number(total)}
                      {index === best ? ` ${text('evolution.isRecord')}` : null}
                    </span>
                  </li>
                ))
                .reverse()}
            </ol>
            <p className="prose">{text('evolution.newestFirst')}</p>
          </>
        )}
      </section>
    </>
  );
}
