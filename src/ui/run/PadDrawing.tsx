import type { CSSProperties } from 'react';
import type { PadButton } from '../navigation/pad';
import { colorOf } from '../navigation/padLook';
import type { PadSize } from '../navigation/padWay';
import type { Side } from './soroban';

/** What a button of the drawing says. Erasing has no word. */
export type PadLabels = Partial<Record<PadButton, string>>;

interface Props {
  labels: PadLabels;
  /** What each hand makes, where that matters. */
  names?: Record<Side, string> | undefined;
  held: ReadonlySet<PadButton>;
  size: PadSize;
}

/**
 * The left half of an Xbox pad seen from the front, measured on a photo of the real one and cut in the middle.
 * The right half is its mirror, and only what is on it changes.
 */
const middle = 473;
const body =
  'M473 130H346C300 131 262 138 236 150C212 161 196 172 187 184C170 216 156 254 143 294C122 356 96 436 80 496C70 536 68 574 74 606C82 642 112 668 150 674C172 664 200 626 228 588C246 563 262 543 282 529C298 518 318 514 342 514H473Z';
/** What shows of it from the front, behind the edge of the body. */
const bumper = 'M345 128L331 115C324 112 300 112 284 114C250 119 224 131 206 151C197 161 191 171 188 180C198 167 214 155 236 146C264 134 302 128 345 128Z';
/** From the front it is hidden, so it is beside the shoulder, seen from the side: hollow where the finger pulls. */
const trigger = 'M20 2H54C66 2 72 8 74 18C76 32 76 44 74 53C67 74 50 85 28 85H11C3 85 0 78 4 70C12 56 15 46 15 35C15 25 13 18 9 11C6 5 12 2 20 2Z';
const eraser = 'M9 5h12v14H9l-7-7zM12 9l6 6m0-6-6 6';

/** The outline is the same in both. The true buttons are small for a number, so they can also be larger. */
const sizes: Record<PadSize, { arm: number; cross: number; far: number; face: number; reach: number; faceAt: number; crossText: number; faceText: number }> = {
  large: { arm: 27, cross: 82, far: 56, face: 42, reach: 66, faceAt: 674, crossText: 50, faceText: 58 },
  real: { arm: 21, cross: 62, far: 43, face: 28, reach: 54, faceAt: 682, crossText: 36, faceText: 40 },
};

const thumbs: Record<Side, readonly (readonly [PadButton, number, number])[]> = {
  left: [['left', -1, 0], ['up', 0, -1], ['right', 1, 0], ['down', 0, 1]],
  right: [['x', -1, 0], ['y', 0, -1], ['b', 1, 0], ['a', 0, 1]],
};
const tops: Record<Side, { bumper: PadButton; trigger: PadButton; small: PadButton }> = {
  left: { bumper: 'lb', trigger: 'lt', small: 'view' },
  right: { bumper: 'rb', trigger: 'rt', small: 'menu' },
};

/**
 * An Xbox pad cut in two, one half for each hand, with what each button writes. Who holds the pad finds the button
 * by where it is, so the names of the buttons stay out.
 */
export function PadDrawing({ labels, names, held, size }: Props) {
  return (
    <div className="pad-drawing" data-size={size} aria-hidden="true">
      {(['left', 'right'] as const).map((side) => (
        <Half key={side} side={side} labels={labels} name={names?.[side]} held={held} size={size} />
      ))}
    </div>
  );
}

function Half({ side, labels, name, held, size }: Omit<Props, 'names'> & { side: Side; name: string | undefined }) {
  const isLeft = side === 'left';
  const x = (at: number) => (isLeft ? at : 2 * middle - at);
  const mirror = isLeft ? undefined : `matrix(-1 0 0 1 ${2 * middle} 0)`;
  const top = tops[side];
  const { arm, cross, far, face, reach, faceAt, crossText, faceText } = sizes[size];
  const [stickX, stickY] = isLeft ? [265, 258] : [581, 396];
  const [thumbX, thumbY] = isLeft ? [367, 400] : [faceAt, 269];
  const isHeld = (button: PadButton) => held.has(button) || undefined;
  const erases = top.trigger === 'lt' && labels.lt === undefined;
  return (
    <svg viewBox={`${isLeft ? 20 : middle - 7} 30 460 655`}>
      <path className="pad-body" d={body} transform={mirror} />
      <circle className="pad-line" cx={stickX} cy={stickY} r={46} />
      <circle className="pad-line" cx={stickX} cy={stickY} r={28} />
      <g className="pad-button pad-top" data-button={top.trigger} data-held={isHeld(top.trigger)}>
        <g transform={mirror}>
          <path d={trigger} transform="translate(40 58) scale(1.25)" />
        </g>
        {erases ? <path className="pad-erase" d={eraser} transform="translate(62 180) scale(2.2)" /> : <text x={x(87)} y={206} fontSize={46}>{labels[top.trigger]}</text>}
      </g>
      <g className="pad-button pad-top" data-button={top.bumper} data-held={isHeld(top.bumper)}>
        <path d={bumper} transform={mirror} />
        <text x={x(290)} y={80} fontSize={56}>
          {labels[top.bumper]}
        </text>
      </g>
      <g className="pad-button pad-small" data-button={top.small} data-held={isHeld(top.small)}>
        <circle cx={x(414)} cy={262} r={23} />
        {isLeft && name === undefined ? null : (
          <path className="pad-erase" d={isLeft ? eraser : 'M4 7h16M4 12h16M4 17h16'} transform={`translate(${x(414) - 14.4} 247.6) scale(1.2)`} />
        )}
      </g>
      {isLeft ? (
        <>
          <circle className="pad-line" cx={thumbX} cy={thumbY} r={cross + 5} />
          <rect className="pad-cross" x={thumbX - arm} y={thumbY - arm} width={2 * arm} height={2 * arm} />
        </>
      ) : null}
      {thumbs[side].map(([button, right, down]) => {
        const [atX, atY] = [thumbX + right * (isLeft ? far : reach), thumbY + down * (isLeft ? far : reach)];
        const long = cross - arm;
        const [width, height] = down === 0 ? [long, 2 * arm] : [2 * arm, long];
        const along = arm + long / 2;
        return (
          <g key={button} className="pad-button" data-button={button} data-held={isHeld(button)}>
            {isLeft ? (
              <rect x={thumbX + right * along - width / 2} y={thumbY + down * along - height / 2} width={width} height={height} />
            ) : (
              <circle cx={atX} cy={atY} r={face} style={{ '--button': colorOf(button) } as CSSProperties} />
            )}
            <text x={atX} y={atY} fontSize={isLeft ? crossText : faceText}>
              {labels[button]}
            </text>
          </g>
        );
      })}
      {/* Under the arch, where the other half would be. */}
      {name === undefined ? null : (
        <text className="pad-hand" x={middle} y={575} fontSize={50} textAnchor={isLeft ? 'end' : 'start'}>
          {name}
        </text>
      )}
    </svg>
  );
}
