import { readTheme, type Theme, type ThemeError } from './format';

const defaultThemeId = 'mix';
/** The first one on a computer, where its bands and its water fit. */
export const wideThemeId = 'blue';

/** Reads theme files by path. A bad file only takes itself out, and says why. */
export function loadThemes(files: Readonly<Record<string, unknown>>): { themes: Theme[]; errors: ThemeError[] } {
  const themes: Theme[] = [];
  const errors: ThemeError[] = [];
  for (const [path, data] of Object.entries(files)) {
    const result = readTheme(data, path.replace(/^.*\/|\.json$/g, ''));
    if (Array.isArray(result)) errors.push(...result);
    else themes.push(result);
  }
  return { themes, errors };
}

/** The wanted theme, or Mix. Undefined only if Mix itself is bad: the page then has the browser's look. */
export function chooseTheme(themes: readonly Theme[], wantedId = defaultThemeId): Theme | undefined {
  return themes.find(({ id }) => id === wantedId) ?? themes.find(({ id }) => id === defaultThemeId);
}
