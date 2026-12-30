import type { CSSProperties } from 'react';
import type { Prompt } from '../../core/engine/question';
import { useI18n } from '../i18n/useI18n';
import type { ShownNumber } from './keeping';
import { KeptNumber } from './KeptNumber';
import { lineJumps, lineStops } from './lineStops';

interface Props {
  prompt: Prompt;
  numbers: readonly ShownNumber[];
  isAsking: boolean;
  onDrop(id: number): void;
}

const placed = (at: number) => ({ '--at': at }) as CSSProperties;

/** The numbers as stops of a walk, at the distance they have, with a jump for each one the person kept. */
export function LineSketch({ prompt, numbers, isAsking, onDrop }: Props) {
  const { text } = useI18n();
  const stops = lineStops(prompt, numbers);
  return (
    <>
      <svg className="run-jumps" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true">
        {lineJumps(prompt, stops).map(([from, to]) => {
          const [start, end] = [from.at * 100, to.at * 100];
          return <path key={to.id} d={`M${start} 10C${start} -2 ${end} -2 ${end} 10`} />;
        })}
      </svg>
      {stops.map(({ value, id, at }, i) =>
        id === null ? (
          <span key={`end-${i}`} className="run-stop" style={placed(at)}>
            {[...String(value)].map((digit, k) => (
              <i key={k}>{digit}</i>
            ))}
          </span>
        ) : (
          <KeptNumber key={id} id={id} value={value} isAsking={isAsking} style={placed(at)} onDrop={onDrop} />
        ),
      )}
      {numbers.length === 0 && isAsking ? (
        <span className="run-place" style={placed(0.5)}>
          {text('run.keepHint')}
        </span>
      ) : null}
    </>
  );
}
