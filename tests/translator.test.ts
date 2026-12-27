import { describe, expect, it } from 'vitest';
import { describePrompt } from '../src/core/engine/question';
import { catalogs } from '../src/ui/i18n/catalogs';
import { lengthen, PSEUDO_LOCALE, withPseudoLocale } from '../src/ui/i18n/pseudoLocale';
import { chooseLocale, createTranslator, listLanguages, pickText } from '../src/ui/i18n/translator';

describe('chooseLocale', () => {
  const available = ['en', 'es', 'pt-BR', 'pt-PT'];

  it.each([
    [['pt-BR'], 'pt-BR'],
    [['pt-PT'], 'pt-PT'],
    [['pt'], 'pt-BR'],
    [['pt-AO'], 'pt-BR'],
    [['es-MX', 'en'], 'es'],
    [['ja', 'es'], 'es'],
    [['ja'], 'en'],
    [[], 'en'],
  ])('for %j gives %s', (wanted, expected) => {
    expect(chooseLocale(available, wanted)).toBe(expected);
  });
});

describe('createTranslator', () => {
  const subtraction = describePrompt({ kind: 'operation', operator: 'subtract', left: 12345, right: 678 });

  it('writes a product with the real multiplication sign', () => {
    const product = describePrompt({ kind: 'operation', operator: 'multiply', left: 12, right: 7 });
    expect(createTranslator(catalogs, 'pt-BR').message(product)).toBe('12 \u00d7 7');
    expect(createTranslator(catalogs, 'en').message(product)).toBe('12 \u00d7 7');
  });

  it('writes a division with the real division sign', () => {
    const division = describePrompt({ kind: 'operation', operator: 'divide', left: 318, right: 6 });
    expect(createTranslator(catalogs, 'pt-BR').message(division)).toBe('318 \u00f7 6');
    expect(createTranslator(catalogs, 'en').message(division)).toBe('318 \u00f7 6');
  });

  it.each([
    ['add', 'add', '8 \u00d7 7 + 19 + 1.006', '8 \u00d7 7 + 19 + 1,006'],
    ['add', 'subtract', '8 \u00d7 7 + 19 \u2212 1.006', '8 \u00d7 7 + 19 \u2212 1,006'],
    ['subtract', 'add', '8 \u00d7 7 \u2212 19 + 1.006', '8 \u00d7 7 \u2212 19 + 1,006'],
    ['subtract', 'subtract', '8 \u00d7 7 \u2212 19 \u2212 1.006', '8 \u00d7 7 \u2212 19 \u2212 1,006'],
  ] as const)('writes a chain that goes on with %s and %s', (second, third, portuguese, english) => {
    const chain = describePrompt({
      kind: 'chain',
      first: { kind: 'operation', operator: 'multiply', left: 8, right: 7 },
      steps: [
        { operator: second, right: 19 },
        { operator: third, right: 1006 },
      ],
    });
    expect(createTranslator(catalogs, 'pt-BR').message(chain)).toBe(portuguese);
    expect(createTranslator(catalogs, 'en').message(chain)).toBe(english);
  });

  it('writes a prompt with the real minus sign and the numbers of the language', () => {
    expect(createTranslator(catalogs, 'pt-BR').message(subtraction)).toBe('12.345 \u2212 678');
    expect(createTranslator(catalogs, 'en').message(subtraction)).toBe('12,345 \u2212 678');
  });

  it('writes a number alone as the language does', () => {
    expect(createTranslator(catalogs, 'pt-BR').number(12345)).toBe('12.345');
  });

  it('uses English when the language lacks the text', () => {
    const partial = { en: { 'language.label': 'Language' }, es: {} };
    expect(createTranslator(partial, 'es').text('language.label')).toBe('Language');
  });
});

it('lists a new language by the name in its own file', () => {
  const withSpanish = { ...catalogs, es: { 'language.name': 'Español' } };
  expect(listLanguages(withSpanish)).toContainEqual({ locale: 'es', name: 'Español' });
});

describe('pickText', () => {
  const name = { 'pt-BR': 'Subida', en: 'Climb' };

  it('picks the text of the language, or English', () => {
    expect(pickText(name, 'pt-BR')).toBe('Subida');
    expect(pickText(name, 'es')).toBe('Climb');
  });

  it('is longer in the pseudo-locale', () => {
    expect(pickText(name, PSEUDO_LOCALE)).toBe('Climbbb');
  });
});

describe('pseudo-locale', () => {
  it('makes every word at least 40% longer', () => {
    expect(lengthen('Play again')).toBe('Playyy againnn');
  });

  it('keeps the values and the signs', () => {
    expect(lengthen('{left} − {right}')).toBe('{left} − {right}');
    expect(lengthen('Points: {points}')).toBe('Pointssss: {points}');
  });

  it('covers every English text and leaves the other languages alone', () => {
    const extended = withPseudoLocale(catalogs);
    expect(Object.keys(extended[PSEUDO_LOCALE] ?? {})).toEqual(Object.keys(catalogs.en));
    expect(createTranslator(extended, PSEUDO_LOCALE).text('language.label')).toBe('Languageeeee');
    expect(extended['pt-BR']).toEqual(catalogs['pt-BR']);
  });
});
