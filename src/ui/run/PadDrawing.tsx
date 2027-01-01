import type { PadButton } from '../navigation/pad';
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
const width = 210;
const body = 'M204 34H124C94 34 73 46 62 70C46 106 32 142 32 166C32 186 44 194 60 194C80 194 90 184 102 168C114 153 124 148 142 148H188Z';
const bumper = 'M43 80C55 46 77 23 118 18';
const eraser = 'M9 5h12v14H9l-7-7zM12 9l6 6m0-6-6 6';
const trigger = 'M14 61C24 24 48 -2 92 -9';
/** Half of a button of the left thumb, and how far from the middle those of the right one are. */
const arm = 18;
const reach = 34;
/** How much the words lean on the arcs on top, as the arcs do. */
const lean = -40;

const thumbs: Record<Side, { center: readonly [number, number]; buttons: readonly (readonly [PadButton, number, number])[] }> = {
  left: { center: [122, 92], buttons: [['left', -1, 0], ['up', 0, -1], ['right', 1, 0], ['down', 0, 1]] },
  right: { center: [width - 122, 92], buttons: [['x', -1, 0], ['y', 0, -1], ['b', 1, 0], ['a', 0, 1]] },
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
  const turn = isLeft ? lean : -lean;
  const mirror = isLeft ? undefined : `matrix(-1 0 0 1 ${width} 0)`;
  const top = tops[side];
  const {
    center: [middle, center],
    buttons,
  } = thumbs[side];
  const isHeld = (button: PadButton) => held.has(button) || undefined;
  return (
    <svg viewBox={`0 -24 ${width} 220`}>
      <g transform={mirror}>
        <path className="pad-body" d={body} />
      </g>
      {([['trigger', trigger, 42, 15], ['bumper', bumper, 70, 38]] as const).map(([part, arc, atX, atY]) => (
        <g key={part} className="pad-button" data-button={top[part]} data-held={isHeld(top[part])}>
          <path className="pad-edge" d={arc} transform={mirror} />
          <path className="pad-arc" d={arc} transform={mirror} pathLength={100} />
          <Label text={labels[top[part]]} isErase={top[part] === 'lt' && labels.lt === undefined} at={[x(atX), atY]} turn={turn} />
        </g>
      ))}
      <g className="pad-button pad-small" data-button={top.small} data-held={isHeld(top.small)}>
        <rect x={x(180) - 15} y={42} width={30} height={20} rx={10} />
        {isLeft && name === undefined ? null : (
          <path className="pad-erase" d={isLeft ? eraser : 'M4 7h16M4 12h16M4 17h16'} transform={`translate(${x(180) - 8.4} 43.6) scale(0.7)`} />
        )}
      </g>
      {isLeft ? <rect className="pad-cross" x={middle - arm} y={center - arm} width={2 * arm} height={2 * arm} /> : null}
      {buttons.map(([button, right, down]) => {
        const far = isLeft ? 2 * arm : reach;
        const [atX, atY] = [middle + right * far, center + down * far];
        return (
          <g key={button} className="pad-button" data-button={button} data-held={isHeld(button)}>
            {isLeft ? <rect x={atX - arm} y={atY - arm} width={2 * arm} height={2 * arm} rx={3} /> : <circle cx={atX} cy={atY} r={20} />}
            <Label text={labels[button]} at={[atX, atY]} />
          </g>
        );
      })}
      {name === undefined ? null : (
        <text className="pad-hand" x={x(154)} y={174}>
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
