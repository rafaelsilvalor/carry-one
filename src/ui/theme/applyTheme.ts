import { contrast } from './contrast';
import type { Theme } from './format';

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

/** Puts the look of the theme on the root of the page, for the stylesheets to use. */
export function applyTheme(theme: Theme, root: { style: Pick<CSSStyleDeclaration, 'setProperty'> }): void {
  for (const [name, value] of Object.entries(cssProperties(theme))) root.style.setProperty(name, value);
}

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
