import { useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import type { MessageKey } from '../i18n/translator';
import { useI18n } from '../i18n/useI18n';
import type { PadButton } from '../navigation/pad';
import { usePadInUse } from '../navigation/padInUse';
import { usePadTyping } from '../navigation/padTyping';
import { usePadGuide, usePadWay } from '../navigation/padWay';
import type { InputSource } from '../../core/telemetry/attempt';
import { EraseIcon, type Key } from './Keypad';
import { PadDrawing, type PadLabels } from './PadDrawing';
import './padKeys.css';
import { higher, strike, type Hands, type Side } from './soroban';

/** In the order of the keys on the screen, which they cover. */
const digits: readonly (readonly [PadButton, Key])[] = [
  ['left', '1'],
  ['up', '2'],
  ['right', '3'],
  ['down', '4'],
  ['lb', '5'],
  ['x', '6'],
  ['y', '7'],
  ['b', '8'],
  ['a', '9'],
  ['rb', '0'],
];

const hands: Record<Side, readonly (readonly [PadButton, string])[]> = {
  left: [['left', '1'], ['up', '2'], ['right', '3'], ['down', '4'], ['lb', '+5']],
  right: [['x', '1'], ['y', '2'], ['b', '3'], ['a', '4'], ['rb', '+5']],
};

const digitLabels: PadLabels = Object.fromEntries(digits);
const handLabels: PadLabels = Object.fromEntries([...hands.left, ...hands.right]);

const letters: Partial<Record<PadButton, string>> = { x: 'X', y: 'Y', b: 'B', a: 'A', lb: 'LB', rb: 'RB', lt: 'LT', rt: 'RT', view: 'View' };
/** Where the arrow of each one points, in degrees from up. */
const turns: Partial<Record<PadButton, number>> = { up: 0, right: 90, down: 180, left: 270 };

interface Props {
  typed: string;
  onPress(key: Key, source: InputSource): void;
  /** The whole number, from the soroban. */
  onWrite(typed: string): void;
  /** Whether there is water around for the drawing. Without it, the bar takes its place. */
  hasRoom?: boolean;
}

/**
 * Answers with a pad, in the way that the person chose, and shows which button does what: over the keys, on a drawing
 * of the pad, or nowhere. It is only drawn for who uses one. A key of the keyboard, the mouse or a finger brings the usual keys back.
 */
export function PadKeys({ typed, onPress, onWrite, hasRoom = false }: Props) {
  const { text, number } = useI18n();
  const isInUse = usePadInUse();
  const [way] = usePadWay();
  const [guide] = usePadGuide();
  const [held, setHeld] = useState<ReadonlySet<PadButton>>(new Set());
  const [making, setMaking] = useState<Hands>({});

  const type = (pressed: readonly PadButton[], nowHeld: ReadonlySet<PadButton>) => {
    setHeld(nowHeld);
    if (pressed.includes('rt')) {
      setMaking({});
      onPress('confirm', way === 'digits' ? 'gamepad_digits' : 'gamepad_soroban');
    } else if (pressed.includes('view')) {
      setMaking({});
      onWrite('');
    } else if (way === 'soroban') {
      const next = strike(making, typed, { pressed, held: nowHeld, at: performance.now() });
      setMaking(next.hands);
      if (next.typed !== typed) onWrite(next.typed);
    } else {
      if (pressed.includes('lt')) onPress('erase', 'gamepad_digits');
      for (const [button, digit] of digits) if (pressed.includes(button)) onPress(digit, 'gamepad_digits');
    }
  };
  // At once: two buttons can come in two frames, and the second one needs what the first one wrote.
  usePadTyping((pressed, nowHeld) => flushSync(() => type(pressed, nowHeld)));

  if (!isInUse || guide === 'none') return null;
  const hundreds = number(100);
  const names: Record<Side, MessageKey> = { left: held.has(higher) ? 'pad.hundreds' : 'pad.tens', right: 'pad.units' };
  const drawing =
    !hasRoom || guide === 'bar' ? null : way === 'digits' ? (
      <PadDrawing held={held} labels={{ ...digitLabels, rt: text('run.confirm') }} />
    ) : (
      <PadDrawing
        held={held}
        labels={{ ...handLabels, lt: hundreds, rt: text('run.confirm') }}
        names={{ left: text(names.left), right: text(names.right) }}
      />
    );
  const key = (button: PadButton, children: ReactNode, isWord = false) => (
    <span key={button} data-held={held.has(button) || undefined} data-word={isWord || undefined}>
      {children}
      <kbd data-button={button}>
        <ButtonName button={button} />
      </kbd>
    </span>
  );
  const answer = key('rt', text('run.confirm'), true);
  if (way === 'digits') {
    return (
      <>
        {drawing}
        <div className="run-pad" data-way={way} aria-hidden="true">
          {digits.map(([button, digit]) => key(button, digit))}
          {key('lt', <EraseIcon />)}
          {answer}
        </div>
      </>
    );
  }
  return (
    <>
      {drawing}
      <div className="run-pad" data-way={way} aria-hidden="true">
        {key(higher, `${hundreds} · ${number(1000)}`, true)}
        {(['left', 'right'] as const).map((side) => (
          <div key={side} className="run-hand">
            <small>{text(names[side])}</small>
            {hands[side].map(([button, bead]) => key(button, bead))}
          </div>
        ))}
        {key('view', <EraseIcon />)}
        {answer}
      </div>
    </>
  );
}

function ButtonName({ button }: { button: PadButton }) {
  const turn = turns[button];
  if (turn === undefined) return letters[button];
  return (
    <svg className="pad-arrow" viewBox="0 0 10 10" style={{ rotate: `${turn}deg` }}>
      <path d="M5 1l4 7H1z" />
    </svg>
  );
}
