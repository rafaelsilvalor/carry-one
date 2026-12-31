import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import blue from '../themes/blue.json';
import mix from '../themes/mix.json';
import { applyTheme } from '../src/ui/theme/applyTheme';
import { contrast } from '../src/ui/theme/contrast';
import { chooseTheme, loadThemes } from '../src/ui/theme/loadThemes';
import { themeFiles } from '../src/ui/theme/themeFiles';
import { chooseTilt } from '../src/ui/theme/tilts';
import { withValue, type Path } from './scenarios';
import { banded, paper } from './themes';

const errorsOf = (theme: unknown, id = 'mix') => loadThemes({ [`themes/${id}.json`]: theme }).errors;

/** The style of a page after each theme is applied to it, in order. */
function pageWith(...themes: unknown[]): Record<string, string> {
  const style: Record<string, string> = {};
  const dataset: DOMStringMap = {};
  for (const data of themes) {
    const { themes: [theme], errors } = loadThemes({ [`${(data as { id: string }).id}.json`]: data });
    if (theme === undefined) throw new Error(JSON.stringify(errors));
    applyTheme(
      theme,
      {
        style: {
          setProperty: (name, value) => void (style[name] = value ?? ''),
          removeProperty: (name) => {
            Reflect.deleteProperty(style, name);
            return '';
          },
        },
        dataset,
      },
      chooseTilt(theme, null),
    );
  }
  return Object.assign(style, dataset);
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

describe('the shape of a theme', () => {
  it.each<[Path, unknown, string, object]>([
    [['tilts'], [], 'shape.tilts', { reason: 'below_min', limit: 1 }],
    [['tilts'], ['deg4', 'deg4'], 'shape.tilts[1]', { reason: 'repeated' }],
    [['tilts', 0], 'deg45', 'shape.tilts[0]', { reason: 'not_allowed' }],
    [['stripe'], 'red', 'shape.stripe', { reason: 'wrong_format' }],
    [['bands', 'answer', 'height'], 2, 'shape.bands.answer.height', { reason: 'unknown_key' }],
    [['water'], { ...blue.shape.water, crest: 'cyan' }, 'shape.water.crest', { reason: 'wrong_format' }],
    [['water'], { ...blue.shape.water, foam: '#ffffff' }, 'shape.water.foam', { reason: 'unknown_key' }],
  ])('is refused with %j = %j', (path, value, pathText, expected) => {
    expect(errorsOf(withValue(banded, ['shape', ...path], value), 'banded')).toEqual([
      expect.objectContaining({ themeId: 'banded', path: pathText, ...expected }),
    ]);
  });

  it.each([
    ['question', 'text', 'shape.bands.question.text', 'shape.bands.question.fill', '#eeeeee'],
    ['answer', 'text', 'shape.bands.answer.text', 'shape.bands.answer.fill', '#0b37b8'],
  ])('needs 4.5:1 for the text of the %s', (name, key, path, background, value) => {
    expect(errorsOf(withValue(banded, ['shape', 'bands', name, key], value), 'banded')).toEqual([
      expect.objectContaining({ path, reason: 'low_contrast', background, limit: 4.5 }),
    ]);
  });

  it('needs 4.5:1 for each text that passes over the stripe', () => {
    const errors = errorsOf(withValue(banded, ['shape', 'stripe'], '#ffffff'), 'banded');
    expect(errors.map(({ path }) => path)).toEqual(['text', 'muted', 'hit', 'miss', 'rung'].map((role) => `colors.${role}`));
  });

  it('needs 4.5:1 for the plate of a very fast hit, which only comes with water', () => {
    const end: Path = ['shape', 'bands', 'question', 'end'];
    expect(errorsOf(withValue(blue, end, '#7a0020'), 'blue')).toEqual([
      expect.objectContaining({ path: 'colors.ink', reason: 'low_contrast', background: 'shape.bands.question.end', limit: 4.5 }),
    ]);
    expect(errorsOf(withValue(banded, end, '#7a0020'), 'banded')).toEqual([]);
  });

  it('needs 4.5:1 for each text on the plates of a panel, which only come with water', () => {
    const muted: Path = ['colors', 'muted'];
    expect(errorsOf(withValue(blue, muted, '#8fb0e0'), 'blue')).toEqual([
      expect.objectContaining({ path: 'colors.muted', reason: 'low_contrast', background: 'surface', limit: 4.5 }),
    ]);
    const { tilts, bands, stripe } = blue.shape;
    expect(errorsOf(withValue(withValue(blue, ['shape'], { tilts, bands, stripe }), muted, '#8fb0e0'), 'blue')).toEqual([]);
  });

  it('gives the wanted tilt, and its first one without a choice or with one that it does not have', () => {
    const { themes: [theme] } = loadThemes({ 'banded.json': banded });
    const { themes: [plain] } = loadThemes({ 'mix.json': mix });
    if (theme === undefined || plain === undefined) throw new Error('Refused');
    expect(chooseTilt(theme, 'deg10')).toBe('deg10');
    expect(chooseTilt(theme, null)).toBe('deg4');
    expect(chooseTilt(theme, 'deg45')).toBe('deg4');
    expect(chooseTilt(plain, 'deg10')).toBeUndefined();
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
      '--font-display': '"Arial", sans-serif',
      '--font-display-weight': '700',
      '--effect-intensity': '0',
    });
  });

  it('puts the bands of a shape on the page, leaning as its first tilt', () => {
    expect(pageWith(banded)).toEqual({
      ...pageWith(mix),
      tilt: 'deg4',
      '--band-question': '#ffffff',
      '--band-question-text': '#071a63',
      '--band-question-end': '#ff2d55',
      '--band-answer': '#0b37b8',
      '--band-answer-text': '#ffffff',
      '--band-answer-end': '#7fe3ff',
      '--band-stripe': '#0d2b3f',
    });
  });

  it('puts the water on the page only when the bands are drawn', () => {
    const { water } = blue.shape;
    expect(pageWith(blue)).toMatchObject({ water: '', '--water-top': water.top, '--water-middle': water.middle, '--water-bottom': water.bottom });
    expect(pageWith(banded)).not.toHaveProperty('water');
    expect(pageWith(blue, mix)).toEqual(pageWith(mix));
  });

  it('leaves nothing of the theme before it', () => {
    expect(pageWith(mix)['color-scheme']).toBe('dark');
    expect(pageWith(mix, paper)).toEqual(pageWith(paper));
    expect(pageWith(banded, mix)).toEqual(pageWith(mix));
  });

  it('is the only source of colors and fonts for the stylesheet', () => {
    const css = readFileSync(new URL('../src/ui/base.css', import.meta.url), 'utf8');
    const used = [...css.matchAll(/var\((--[\w-]+)[,)]/g)].map(([, name]) => name);
    expect(Object.keys(pageWith(mix))).toEqual(expect.arrayContaining(used));
    const looks = [...css.matchAll(/^\s*(?:color|background|border|outline|font-family|font-weight):(.*);/gm)];
    expect(looks.length).toBeGreaterThan(5);
    for (const [line, value] of looks) expect(value, line).toMatch(/var\(--/);
  });
  it.each([
    ['run.css', mix, 20],
    ['bands.css', banded, 9],
  ])('is the only source of colors and fonts for %s', (file, theme, least) => {
    const css = readFileSync(new URL(`../src/ui/run/${file}`, import.meta.url), 'utf8');
    const used = [...css.matchAll(/var\((--(?:color|font|effect|band)-[\w-]+)\)/g)].map(([, name]) => name);
    expect(used.length).toBeGreaterThan(5);
    expect(Object.keys(pageWith(theme))).toEqual(expect.arrayContaining(used));
    const looks = [...css.matchAll(/^\s*(--(?:tone|band|end)|(?:[\w-]+-)?color|background|border[\w-]*|outline|fill|stroke|box-shadow|font-family):(.*);/gm)];
    expect(looks.length).toBeGreaterThan(least);
    for (const [line, , value = ''] of looks) {
      const words = value.replace(/var\(--[\w-]+\)|-?[\d.]+(?:[a-z]+|%)?/g, '').match(/[#\w-]+/g) ?? [];
      expect(['none', 'solid', 'max', 'currentColor', 'transparent', 'linear-gradient', 'calc', 'atan', '-'], line).toEqual(expect.arrayContaining(words));
    }
  });
});
