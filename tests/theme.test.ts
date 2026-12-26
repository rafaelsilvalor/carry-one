import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import mix from '../themes/mix.json';
import { applyTheme } from '../src/ui/theme/applyTheme';
import { contrast } from '../src/ui/theme/contrast';
import { chooseTheme, loadThemes } from '../src/ui/theme/loadThemes';
import { themeFiles } from '../src/ui/theme/themeFiles';
import { withValue, type Path } from './scenarios';

/** Light, serif and quiet: as far from Mix as the format goes. */
const paper = {
  ...mix,
  id: 'paper',
  name: { en: 'Paper' },
  colors: {
    bg: '#ffffff',
    surface: '#eeeeee',
    line: '#767676',
    text: '#111111',
    muted: '#555555',
    ink: '#ffffff',
    hit: '#0b5c2e',
    miss: '#a01818',
    rung: '#0b4a8f',
    streak: '#7a1f7a',
  },
  typography: {
    text: { family: ['Georgia', 'serif'], weight: 400 },
    display: { family: ['Courier New', 'monospace'], weight: 700 },
  },
  effectIntensity: 0,
};

const errorsOf = (theme: unknown) => loadThemes({ 'themes/mix.json': theme }).errors;

/** The style of a page after each theme is applied to it, in order. */
function pageWith(...themes: unknown[]): Record<string, string> {
  const style: Record<string, string> = {};
  for (const data of themes) {
    const { themes: [theme], errors } = loadThemes({ [`${(data as { id: string }).id}.json`]: data });
    if (theme === undefined) throw new Error(JSON.stringify(errors));
    applyTheme(theme, { style: { setProperty: (name, value) => void (style[name] = value ?? '') } });
  }
  return style;
}

describe('contrast', () => {
  it.each([
    ['#000000', '#ffffff', 21],
    ['#ffffff', '#ffffff', 1],
    ['#767676', '#ffffff', 4.54],
    ['#777777', '#ffffff', 4.48],
    ['#ff0000', '#ffffff', 4.0],
    ['#0000ff', '#ffffff', 8.59],
  ])('of %s and %s is the published %d', (one, other, published) => {
    expect(contrast(one, other)).toBeCloseTo(published, 2);
    expect(contrast(other, one)).toBeCloseTo(published, 2);
  });
});

describe('the files in themes/', () => {
  const names = readdirSync(new URL('../themes/', import.meta.url));

  it('are all found and all valid', () => {
    const { themes, errors } = loadThemes(themeFiles);
    expect(errors).toEqual([]);
    expect(themes.map(({ id }) => `${id}.json`).sort()).toEqual(names.sort());
    expect(themes).toContainEqual(mix);
  });
});

describe('a theme with low contrast is refused', () => {
  // On black, the greys #757575 and #737373 are the last with 4.5 and the first below it, and #5a5a5a has 3.0.
  const dark = withValue(withValue(mix, ['colors', 'bg'], '#000000'), ['colors', 'surface'], '#000000');

  it.each(['text', 'muted', 'hit', 'miss', 'rung', 'streak'])('%s needs 4.5:1 on the page', (role) => {
    const against = (color: string) =>
      errorsOf(withValue(dark, ['colors', role], color)).filter(({ background }) => background === 'bg');
    expect(against('#757575')).toEqual([]);
    expect(against('#737373')).toEqual([
      { themeId: 'mix', path: `colors.${role}`, reason: 'low_contrast', value: '#737373', background: 'bg', ratio: 4.42, limit: 4.5 },
    ]);
  });

  it('text needs 4.5:1 on a key', () => {
    expect(errorsOf(withValue(mix, ['colors', 'surface'], '#808080'))).toContainEqual(
      expect.objectContaining({ path: 'colors.text', reason: 'low_contrast', background: 'surface', limit: 4.5 }),
    );
  });

  it('the ring of the focus needs 3:1 on a control', () => {
    const onControl = (color: string) =>
      errorsOf(withValue(dark, ['colors', 'rung'], color)).filter(({ background }) => background === 'surface');
    expect(onControl('#5a5a5a')).toEqual([]);
    expect(onControl('#575757')).toMatchObject([{ path: 'colors.rung', reason: 'low_contrast', limit: 3 }]);
  });

  it.each(['line', 'text', 'hit', 'miss', 'rung', 'streak'])('ink needs 4.5:1 on %s', (role) => {
    const errors = errorsOf(withValue(mix, ['colors', role], '#3f3f3f'));
    expect(errors).toContainEqual(expect.objectContaining({ path: 'colors.ink', background: role, limit: 4.5 }));
  });

  it('the line of the large question needs 3:1 on the page', () => {
    const onPage = (color: string) =>
      errorsOf(withValue(dark, ['colors', 'line'], color)).filter(({ path }) => path === 'colors.line');
    expect(onPage('#5a5a5a')).toEqual([]);
    expect(onPage('#575757')).toMatchObject([{ reason: 'low_contrast', background: 'bg', ratio: 2.9, limit: 3 }]);
  });
});

describe('an impossible value is refused with the field, the value and the limit', () => {
  const note = ['sounds', 'hit', 0] as const;
  it.each<[Path, unknown, string, object]>([
    [['colors', 'hit'], 'red', 'colors.hit', { reason: 'wrong_format' }],
    [['colors', 'hit'], '#fff', 'colors.hit', { reason: 'wrong_format' }],
    [['colors', 'hit'], '#ffffff;', 'colors.hit', { reason: 'wrong_format' }],
    [['colors', 'hit'], 'url(https://example.com/a.png)', 'colors.hit', { reason: 'wrong_format' }],
    [['colors', 'glow'], '#ffffff', 'colors.glow', { reason: 'unknown_key' }],
    [['typography', 'text', 'family'], [], 'typography.text.family', { reason: 'below_min', limit: 1 }],
    [['typography', 'text', 'family', 0], 'a"; color: red', 'typography.text.family[0]', { reason: 'wrong_format' }],
    [['typography', 'text', 'family', 0], 'url(//example.com)', 'typography.text.family[0]', { reason: 'wrong_format' }],
    [['typography', 'text', 'family', 0], 'Arial\n', 'typography.text.family[0]', { reason: 'wrong_format' }],
    [['typography', 'text', 'weight'], 1000, 'typography.text.weight', { reason: 'above_max', limit: 900 }],
    [['sounds', 'hit'], Array(7).fill(mix.sounds.hit[0]), 'sounds.hit', { reason: 'above_max', limit: 6 }],
    [[...note, 'wave'], 'noise', 'sounds.hit[0].wave', { reason: 'not_allowed', limit: ['sine', 'triangle', 'square', 'sawtooth'] }],
    [[...note, 'gain'], 1, 'sounds.hit[0].gain', { reason: 'above_max', limit: 0.3 }],
    [[...note, 'durationMs'], 5000, 'sounds.hit[0].durationMs', { reason: 'above_max', limit: 250 }],
    [[...note, 'frequency'], 12_000, 'sounds.hit[0].frequency', { reason: 'above_max', limit: 4000 }],
    [['effectIntensity'], 1.1, 'effectIntensity', { reason: 'above_max', limit: 1 }],
    [['effectIntensity'], -0.1, 'effectIntensity', { reason: 'below_min', limit: 0 }],
    [['name', 'fr'], '', 'name.fr', { reason: 'wrong_format' }],
    [['id'], 'other', 'id', { reason: 'not_allowed', limit: ['mix'] }],
    [['scoring'], { every: 1 }, 'scoring', { reason: 'unknown_key' }],
    [['css'], 'body{}', 'css', { reason: 'unknown_key' }],
  ])('%j = %j', (path, value, pathText, expected) => {
    expect(errorsOf(withValue(mix, path, value))).toEqual([
      expect.objectContaining({ themeId: 'mix', path: pathText, value, ...expected }),
    ]);
  });

  it('says what is missing, and refuses a file that is not an object', () => {
    expect(errorsOf(withValue(mix, ['colors', 'miss'], undefined))).toEqual([
      { themeId: 'mix', path: 'colors.miss', reason: 'missing' },
    ]);
    expect(errorsOf([])).toMatchObject([{ path: '', reason: 'wrong_type', limit: 'object' }]);
  });

  it('accepts a silent theme', () => {
    expect(errorsOf(withValue(mix, ['sounds', 'hit'], []))).toEqual([]);
  });
});

describe('choosing a theme', () => {
  const broken = withValue(paper, ['colors', 'bg'], 'white');

  it('gives the one asked for', () => {
    const { themes } = loadThemes({ 'mix.json': mix, 'paper.json': paper });
    expect(chooseTheme(themes, 'paper')?.id).toBe('paper');
  });

  it('gives Mix when the file is bad, and keeps the errors', () => {
    const { themes, errors } = loadThemes({ 'paper.json': broken, 'mix.json': mix });
    expect(chooseTheme(themes, 'paper')?.id).toBe('mix');
    expect(errors).toMatchObject([{ themeId: 'paper', path: 'colors.bg', reason: 'wrong_format', value: 'white' }]);
  });
});

describe('applying a theme', () => {
  it('puts the whole look of the file on the page', () => {
    expect(pageWith(paper)).toEqual({
      'color-scheme': 'light',
      '--color-bg': '#ffffff',
      '--color-surface': '#eeeeee',
      '--color-line': '#767676',
      '--color-text': '#111111',
      '--color-muted': '#555555',
      '--color-ink': '#ffffff',
      '--color-hit': '#0b5c2e',
      '--color-miss': '#a01818',
      '--color-rung': '#0b4a8f',
      '--color-streak': '#7a1f7a',
      '--font-text': '"Georgia", serif',
      '--font-text-weight': '400',
      '--font-display': '"Courier New", monospace',
      '--font-display-weight': '700',
      '--effect-intensity': '0',
    });
  });

  it('leaves nothing of the theme before it', () => {
    expect(pageWith(mix)['color-scheme']).toBe('dark');
    expect(pageWith(mix, paper)).toEqual(pageWith(paper));
  });

  it('is the only source of colors and fonts for the stylesheet', () => {
    const css = readFileSync(new URL('../src/ui/base.css', import.meta.url), 'utf8');
    const used = [...css.matchAll(/var\((--[\w-]+)[,)]/g)].map(([, name]) => name);
    expect(Object.keys(pageWith(mix))).toEqual(expect.arrayContaining(used));
    const looks = [...css.matchAll(/^\s*(?:color|background|border|outline|font-family|font-weight):(.*);/gm)];
    expect(looks.length).toBeGreaterThan(5);
    for (const [line, value] of looks) expect(value, line).toMatch(/var\(--/);
  });
  it('is the only source of colors and fonts for the run screen', () => {
    const css = readFileSync(new URL('../src/ui/run/run.css', import.meta.url), 'utf8');
    const used = [...css.matchAll(/var\((--(?:color|font|effect)-[\w-]+)\)/g)].map(([, name]) => name);
    expect(used.length).toBeGreaterThan(5);
    expect(Object.keys(pageWith(mix))).toEqual(expect.arrayContaining(used));
    const looks = [...css.matchAll(/^\s*(--tone|(?:[\w-]+-)?color|background|border[\w-]*|outline|fill|stroke|box-shadow|font-family):(.*);/gm)];
    expect(looks.length).toBeGreaterThan(20);
    for (const [line, , value = ''] of looks) {
      const words = value.replace(/var\(--[\w-]+\)|-?[\d.]+(?:[a-z]+|%)?/g, '').match(/[#\w-]+/g) ?? [];
      expect(['none', 'solid', 'max', 'currentColor', 'transparent'], line).toEqual(expect.arrayContaining(words));
    }
  });
});
