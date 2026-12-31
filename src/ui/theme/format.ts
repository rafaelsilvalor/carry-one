import { z } from 'zod';
import type { FormatError } from '../../core/scenario/errors';
import { errorsIn, idFormat, localizedText } from '../../core/scenario/format';
import { contrast } from './contrast';
import { tilts } from './tilts';

// Ceilings for the ears: a sound lasts at most 1.5 s, and never plays near full volume.
const maxNotes = 6;
const maxNoteMs = 250;
const maxGain = 0.3;

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);

// Only letters, digits, spaces and hyphens, so a name cannot leave its place in the CSS.
const family = z.string().regex(/^[A-Za-z][A-Za-z0-9 -]{0,39}$/);

const font = z.strictObject({
  /** In order of preference. The device needs to have them, or the game to bundle them. */
  family: z.array(family).min(1).max(8),
  weight: z.int().min(100).max(900),
});

const note = z.strictObject({
  wave: z.enum(['sine', 'triangle', 'square', 'sawtooth']),
  /** In hertz. */
  frequency: z.number().min(100).max(4000),
  durationMs: z.int().min(20).max(maxNoteMs),
  /** For a GainNode: 0 is silent and 1 would be full volume. */
  gain: z.number().min(0).max(maxGain),
});

/** Played one after the other. Empty is silence. */
const sound = z.array(note).max(maxNotes);

/** From the left side of the screen, behind something large. */
const band = z.strictObject({
  fill: color,
  /** On top of `fill`. */
  text: color,
  /** The tip on the right. Nothing is written there. */
  end: color,
});

/** Moving water behind everything. No text touches it: each one gets a plate of `bg` or a band. */
const water = z.strictObject({
  top: color,
  middle: color,
  bottom: color,
  /** What rises in the stripe with the hits in a row, and the edge of its waves. */
  tide: color,
  crest: color,
});

const shape = z.strictObject({
  /** The ways to lean that the person can choose. The first is the one before any choice. */
  tilts: z
    .array(z.enum(tilts))
    .min(1)
    .max(tilts.length)
    .check(({ value, issues }) => {
      for (const [index, tilt] of value.entries()) {
        if (value.indexOf(tilt) === index) continue;
        issues.push({ code: 'custom', input: tilt, path: [index], params: { reason: 'repeated' } });
      }
    }),
  bands: z.strictObject({
    question: band,
    answer: band,
  }),
  /** The wide one on the right of the page, under everything. */
  stripe: color,
  water: water.optional(),
});

const themeFormat = z.strictObject({
  id: idFormat,
  name: localizedText,
  colors: z.strictObject({
    bg: color,
    /** Keys and controls. */
    surface: color,
    /** The line of the sum, and borders of controls. */
    line: color,
    text: color,
    muted: color,
    /** Text on top of any bright color. */
    ink: color,
    hit: color,
    miss: color,
    rung: color,
    streak: color,
  }),
  typography: z.strictObject({
    text: font,
    /** The question, the title and the shouts between questions. */
    display: font,
  }),
  sounds: z.strictObject({ hit: sound, miss: sound, rung: sound, record: sound }),
  /** From 0, only a change of color, to 1, the whole party. */
  effectIntensity: z.number().min(0).max(1),
  /** Bands behind the question. Without it, the screen has none. */
  shape: shape.optional(),
});

export type Theme = z.infer<typeof themeFormat>;
export type Note = z.infer<typeof note>;
export type SoundName = keyof Theme['sounds'];
export type ColorRole = keyof Theme['colors'];
export type Shape = NonNullable<Theme['shape']>;
export type WaterColors = NonNullable<Shape['water']>;

export interface ThemeError extends Omit<FormatError, 'reason'> {
  /** The name of the file, without `.json`. */
  themeId: string;
  reason: FormatError['reason'] | 'low_contrast';
  /** Only for `low_contrast`: what is behind the color in `path`, and the contrast they have. */
  background?: ColorRole | `shape.${string}`;
  ratio?: number;
}

/**
 * Every pair the screens may use. A screen with a new pair adds it here first. The large question
 * is `text` on `bg`, which small texts also use, so it gets 4.5 and not only the 3 it needs.
 */
const pairs: readonly { front: ColorRole; behind: readonly ColorRole[]; min: number }[] = [
  { front: 'text', behind: ['bg', 'surface'], min: 4.5 },
  { front: 'muted', behind: ['bg'], min: 4.5 },
  { front: 'hit', behind: ['bg'], min: 4.5 },
  { front: 'miss', behind: ['bg'], min: 4.5 },
  { front: 'rung', behind: ['bg'], min: 4.5 },
  { front: 'streak', behind: ['bg'], min: 4.5 },
  { front: 'ink', behind: ['line', 'text', 'hit', 'miss', 'rung', 'streak'], min: 4.5 },
  // Not a text: the ring of a focused key or button.
  { front: 'rung', behind: ['surface'], min: 3 },
  // Not a text: the bars of the records, and the mark of what comes back today.
  { front: 'hit', behind: ['surface'], min: 3 },
  { front: 'streak', behind: ['surface'], min: 3 },
  // Not a text: it is part of the large question, and the border of controls.
  { front: 'line', behind: ['bg'], min: 3 },
];

export function readTheme(data: unknown, themeId: string): Theme | ThemeError[] {
  const result = themeFormat.safeParse(data);
  if (!result.success) return errorsIn(result.error, data).map((error) => ({ themeId, ...error }));
  const theme = result.data;
  if (theme.id !== themeId) {
    return [{ themeId, path: 'id', reason: 'not_allowed', value: theme.id, limit: [themeId] }];
  }
  const errors = contrastErrors(theme);
  return errors.length > 0 ? errors : theme;
}

/** What passes over the stripe of a shape: the corners, the ring of their focus and the note under the answer. */
const overStripe = ['text', 'muted', 'hit', 'miss', 'rung'] as const;

/** What is written on the plates of a panel over the water (panels.css), besides the text, which any theme has on its surface. */
const onPlates = ['muted', 'rung', 'miss'] as const;

function contrastErrors({ id, colors, shape }: Theme): ThemeError[] {
  const check = (path: string, value: string, background: NonNullable<ThemeError['background']>, behind: string, min: number) => {
    const ratio = contrast(value, behind);
    if (ratio >= min) return [];
    // Rounded down, so 4.499 does not read as the 4.5 it missed.
    const rounded = Math.floor(ratio * 100) / 100;
    return [{ themeId: id, path, reason: 'low_contrast', value, background, ratio: rounded, limit: min } satisfies ThemeError];
  };
  const errors = pairs.flatMap(({ front, behind, min }) =>
    behind.flatMap((background) => check(`colors.${front}`, colors[front], background, colors[background], min)),
  );
  if (shape === undefined) return errors;
  const { question, answer } = shape.bands;
  return [
    ...errors,
    ...check('shape.bands.question.text', question.text, 'shape.bands.question.fill', question.fill, 4.5),
    ...check('shape.bands.answer.text', answer.text, 'shape.bands.answer.fill', answer.fill, 4.5),
    ...overStripe.flatMap((front) => check(`colors.${front}`, colors[front], 'shape.stripe', shape.stripe, 4.5)),
    ...(shape.water === undefined
      ? []
      : [
          // The plate of a very fast hit (water.css).
          ...check('colors.ink', colors.ink, 'shape.bands.question.end', question.end, 4.5),
          ...onPlates.flatMap((front) => check(`colors.${front}`, colors[front], 'surface', colors.surface, 4.5)),
          // The weak point after a new record, and the record itself after any other run.
          ...check('colors.ink', colors.ink, 'shape.bands.question.fill', question.fill, 4.5),
        ]),
  ];
}
