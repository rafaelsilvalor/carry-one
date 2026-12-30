import { memo } from 'react';
import { useI18n } from '../i18n/useI18n';
import { shownNumbers, type Keeping } from './keeping';
import './places.css';

interface Props {
  /** How many numbers fit in this question. With 0 the row is empty, and nothing else moves. */
  slots: number;
  keeping: Keeping;
  /** False under the feedback, where the numbers only stay to be read. */
  isAsking: boolean;
  onDrop(id: number): void;
}

/** The numbers kept on the way to the answer, each in a place of its own. It never says whether they are right. */
export const Places = memo(function Places({ slots, keeping, isAsking, onDrop }: Props) {
  const { text } = useI18n();
  const numbers = shownNumbers(keeping);
  const firstFree = Array.from({ length: slots }, (_, place) => place).find((place) => numbers.every((kept) => kept.place !== place));
  return (
    <div className="run-places" role={slots === 0 ? undefined : 'group'} aria-label={slots === 0 ? undefined : text('run.kept')}>
      {Array.from({ length: slots }, (_, place) => {
        const number = numbers.find((kept) => kept.place === place);
        if (number === undefined) {
          return (
            <span key={`free-${place}`} className="run-place">
              {place === firstFree && isAsking ? text('run.keepHint') : null}
            </span>
          );
        }
        const { id, value } = number;
        return (
          // The button leaves with its number, or it would keep the focus, and Enter would press it instead of answering.
          <button key={id} type="button" disabled={!isAsking} aria-label={`${text('run.drop')} ${value}`} onClick={() => onDrop(id)}>
            {[...String(value)].map((digit, i) => (
              <i key={i}>{digit}</i>
            ))}
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        );
      })}
    </div>
  );
});
