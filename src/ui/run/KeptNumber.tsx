import type { CSSProperties } from 'react';
import { useI18n } from '../i18n/useI18n';

interface Props {
  id: number;
  value: number;
  /** False under the feedback, where the number only stays to be read. */
  isAsking: boolean;
  style?: CSSProperties;
  onDrop(id: number): void;
}

/** A click takes it off. It leaves the page with its number, or it would keep the focus, and Enter would press it instead of answering. */
export function KeptNumber({ id, value, isAsking, style, onDrop }: Props) {
  const { text } = useI18n();
  return (
    <button
      type="button"
      disabled={!isAsking}
      style={style}
      aria-label={`${text('run.drop')} ${value}`}
      // The others can move to its place, and the second press of a double one is not for them.
      onClick={({ detail }) => detail < 2 && onDrop(id)}
    >
      {[...String(value)].map((digit, i) => (
        <i key={i}>{digit}</i>
      ))}
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 6l12 12M18 6 6 18" />
      </svg>
    </button>
  );
}
