import { contrast } from './contrast';
import type { Shape, Theme } from './format';
import type { Tilt } from './tilts';

/** Words of CSS, which only work without quotes. Any other family is a name. */
const genericFamilies = [
  'system-ui',
  'sans-serif',
  'serif',
  'monospace',
  'ui-sans-serif',
  'ui-serif',
  'ui-monospace',
  'ui-rounded',
];

interface Root {
  style: Pick<CSSStyleDeclaration, 'setProperty' | 'removeProperty'>;
  dataset: DOMStringMap;
}

/**
 * Puts the look of the theme on the root of the page, for the stylesheets to use. Without a `tilt` no
 * band is drawn, whatever the theme: run/bands.css only works under `data-tilt`.
 */
export function applyTheme(theme: Theme, root: Root, tilt?: Tilt): void {
  for (const [name, value] of Object.entries(cssProperties(theme))) root.style.setProperty(name, value);
  for (const [name, read] of Object.entries(bandProperties)) {
    if (theme.shape === undefined) root.style.removeProperty(name);
    else root.style.setProperty(name, read(theme.shape));
  }
  if (tilt === undefined) delete root.dataset.tilt;
  else root.dataset.tilt = tilt;
  for (const place of ['top', 'middle', 'bottom'] as const) {
    const color = theme.shape?.water?.[place];
    if (color === undefined) root.style.removeProperty(`--water-${place}`);
    else root.style.setProperty(`--water-${place}`, color);
  }
  if (tilt === undefined || theme.shape?.water === undefined) delete root.dataset.water;
  else root.dataset.water = '';
}

const bandProperties: Record<string, (shape: Shape) => string> = {
  '--band-question': ({ bands }) => bands.question.fill,
  '--band-question-text': ({ bands }) => bands.question.text,
  '--band-question-end': ({ bands }) => bands.question.end,
  '--band-answer': ({ bands }) => bands.answer.fill,
  '--band-answer-text': ({ bands }) => bands.answer.text,
  '--band-answer-end': ({ bands }) => bands.answer.end,
  '--band-stripe': ({ stripe }) => stripe,
};

/** For what the browser draws, like the list of a select and the scroll bars. */
export function colorScheme({ colors }: Theme): 'dark' | 'light' {
  return contrast(colors.bg, '#ffffff') > contrast(colors.bg, '#000000') ? 'dark' : 'light';
}

function cssProperties(theme: Theme): Record<string, string> {
  const { colors, typography, effectIntensity } = theme;
  return {
    'color-scheme': colorScheme(theme),
    ...Object.fromEntries(Object.entries(colors).map(([role, color]) => [`--color-${role}`, color])),
    ...Object.fromEntries(
      Object.entries(typography).flatMap(([role, { family, weight }]) => [
        [`--font-${role}`, family.map(cssFamily).join(', ')],
        [`--font-${role}-weight`, String(weight)],
      ]),
    ),
    '--effect-intensity': String(effectIntensity),
  };
}

function cssFamily(name: string): string {
  return genericFamilies.includes(name) ? name : `"${name}"`;
}
