import type { CSSProperties } from 'react';
import type { PadButton } from './pad';
import './padGlyph.css';
import { colorOf, padLook } from './padLook';

/** Where the arrow of each one points, in degrees from up. */
const turns: Partial<Record<PadButton, number>> = { up: 0, right: 90, down: 180, left: 270 };

/** A button of the pad as it looks in the hand: dark, with its letter in its color. */
export function PadGlyph({ button }: { button: PadButton }) {
  const color = colorOf(button);
  if (color !== undefined) {
    return (
      <kbd className="pad-face" style={{ '--button': color } as CSSProperties}>
        {padLook.names[button]}
      </kbd>
    );
  }
  const turn = turns[button];
  if (turn === undefined) return <kbd>{padLook.names[button]}</kbd>;
  return (
    <kbd>
      <svg className="pad-arrow" viewBox="0 0 10 10" style={{ rotate: `${turn}deg` }}>
        <path d="M5 1l4 7H1z" />
      </svg>
    </kbd>
  );
}

/** The cross, with the two arms that count here. */
export function PadCross({ along }: { along: 'x' | 'y' }) {
  return (
    <svg className="pad-cross-glyph" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8.5 1.5h7v7h7v7h-7v7h-7v-7h-7v-7h7z" />
      <path className="pad-arms" d={along === 'y' ? 'M12 3.2l2.6 4H9.4zM12 20.8l2.6-4H9.4z' : 'M3.2 12l4-2.6v5.2zM20.8 12l-4-2.6v5.2z'} />
    </svg>
  );
}
