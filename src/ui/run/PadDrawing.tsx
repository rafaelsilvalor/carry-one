import type { CSSProperties } from 'react';
import type { PadButton } from '../navigation/pad';
import { colorOf } from '../navigation/padLook';
import type { Side } from './soroban';

/** What a button of the drawing says. Erasing has no word. */
export type PadLabels = Partial<Record<PadButton, string>>;

interface Props {
  labels: PadLabels;
  /** What each hand makes, where that matters. */
  names?: Record<Side, string> | undefined;
  held: ReadonlySet<PadButton>;
}

/** Of the left hand. The right one is its mirror, and only the buttons of the thumb are of another shape. */
const width = 252;
/** The front of the pad, cut near the middle: the shoulder, the grip going out and down, and the arch below. */
const body = 'M246 76C206 71 176 72 150 79C130 84 119 92 113 104L85 97C74 126 62 160 56 194C50 226 50 252 62 270C76 290 104 288 121 266C135 248 147 227 165 215C177 208 190 206 206 206H232Z';
/** Seen from the front: a band along the top, which turns down at the shoulder. */
const bumper = 'M240 47C194 40 143 45 113 59C98 66 89 77 86 90L108 96C113 84 125 77 147 71C177 64 206 64 238 68Z';
/** Seen from the side: flat on top, hollow where the finger pulls, and with the tip that comes out. */
const trigger = 'M20 2H54C66 2 72 8 74 18C76 32 76 44 74 53C67 74 50 85 28 85H11C3 85 0 78 4 70C12 56 15 46 15 35C15 25 13 18 9 11C6 5 12 2 20 2Z';
const eraser = 'M9 5h12v14H9l-7-7zM12 9l6 6m0-6-6 6';
/** Half of a button of the left thumb, and how far from the middle those of the right one are. */
const arm = 18;
const reach = 37;

const thumbs: Record<Side, { center: readonly [number, number]; buttons: readonly (readonly [PadButton, number, number])[] }> = {
  left: { center: [158, 144], buttons: [['left', -1, 0], ['up', 0, -1], ['right', 1, 0], ['down', 0, 1]] },
  right: { center: [width - 158, 144], buttons: [['x', -1, 0], ['y', 0, -1], ['b', 1, 0], ['a', 0, 1]] },
};
const tops: Record<Side, { bumper: PadButton; trigger: PadButton; small: PadButton }> = {
  left: { bumper: 'lb', trigger: 'lt', small: 'view' },
  right: { bumper: 'rb', trigger: 'rt', small: 'menu' },
};

/**
 * The two ends of an Xbox pad, one for each hand, with what each button writes in its own place. Who holds the pad
 * finds the button by where it is, so the names of the buttons stay out.
 */
export function PadDrawing({ labels, names, held }: Props) {
  return (
    <div className="pad-drawing" aria-hidden="true">
      {(['left', 'right'] as const).map((side) => (
        <Half key={side} side={side} labels={labels} name={names?.[side]} held={held} />
      ))}
    </div>
  );
}

function Half({ side, labels, name, held }: { side: Side; labels: PadLabels; name: string | undefined; held: ReadonlySet<PadButton> }) {
  const isLeft = side === 'left';
  const x = (at: number) => (isLeft ? at : width - at);
  const mirror = isLeft ? undefined : `matrix(-1 0 0 1 ${width} 0)`;
  const top = tops[side];
  const {
    center: [middle, center],
    buttons,
  } = thumbs[side];
  const isHeld = (button: PadButton) => held.has(button) || undefined;
  return (
    <svg viewBox={`0 0 ${width} 288`}>
      <g transform={mirror}>
        <path className="pad-body" d={body} />
      </g>
      {([['trigger', trigger, 44, 42, 0], ['bumper', bumper, 162, 56, -5]] as const).map(([part, shape, atX, atY, lean]) => (
        <g key={part} className="pad-button pad-top" data-button={top[part]} data-held={isHeld(top[part])}>
          <path d={shape} transform={mirror} />
          <Label text={labels[top[part]]} isErase={top[part] === 'lt' && labels.lt === undefined} at={[x(atX), atY]} turn={isLeft ? lean : -lean} />
        </g>
      ))}
      <g className="pad-button pad-small" data-button={top.small} data-held={isHeld(top.small)}>
        <rect x={x(216) - 15} y={84} width={30} height={20} rx={10} />
        {isLeft && name === undefined ? null : (
          <path className="pad-erase" d={isLeft ? eraser : 'M4 7h16M4 12h16M4 17h16'} transform={`translate(${x(216) - 8.4} 85.6) scale(0.7)`} />
        )}
      </g>
      {isLeft ? <circle className="pad-dish" cx={middle} cy={center} r={60} /> : null}
      {isLeft ? <rect className="pad-cross" x={middle - arm} y={center - arm} width={2 * arm} height={2 * arm} /> : null}
      {buttons.map(([button, right, down]) => {
        const far = isLeft ? 2 * arm : reach;
        const [atX, atY] = [middle + right * far, center + down * far];
        return (
          <g key={button} className="pad-button" data-button={button} data-held={isHeld(button)}>
            {isLeft ? <rect x={atX - arm} y={atY - arm} width={2 * arm} height={2 * arm} rx={3} /> : <circle cx={atX} cy={atY} r={22} style={{ '--button': colorOf(button) } as CSSProperties} />}
            <Label text={labels[button]} at={[atX, atY]} />
          </g>
        );
      })}
      {name === undefined ? null : (
        <text className="pad-hand" x={x(207)} y={243}>
          {name}
        </text>
      )}
    </svg>
  );
}

function Label({ text, isErase = false, at: [x, y], turn = 0 }: { text?: string | undefined; isErase?: boolean; at: readonly [number, number]; turn?: number }) {
  const transform = `translate(${x} ${y}) rotate(${turn})`;
  if (isErase) return <path className="pad-erase" d={eraser} transform={`${transform} translate(-12 -12)`} />;
  return (
    <text transform={transform} dy="0.36em" data-long={(text !== undefined && text.length > 2) || undefined}>
      {text}
    </text>
  );
}
