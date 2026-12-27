import type en from '../../../locales/en.json';
import type { Message } from '../../core/engine/question';
import { lengthen, PSEUDO_LOCALE } from './pseudoLocale';

export type MessageKey = keyof typeof en;
export type Catalog = Record<string, string>;
export type Catalogs = { en: Catalog } & Record<string, Catalog>;

/** A name or description inside a scenario or a theme. */
export type LocalizedText = { en: string } & Record<string, string>;

export interface Translator {
  locale: string;
  /** For the screens: a key that does not exist does not compile. */
  text(key: MessageKey, values?: Message['values']): string;
  /** For what the core returns. */
  message(message: Message): string;
  /** For a number without a sentence around it. */
  number(value: number): string;
}

const baseOf = (locale: string) => locale.split('-')[0];

/** The first wanted language that exists, exactly or by its base (pt gives pt-BR), or English. */
export function chooseLocale(available: readonly string[], wanted: readonly string[]): string {
  for (const locale of wanted) {
    if (available.includes(locale)) return locale;
    const related = available.find((other) => baseOf(other) === baseOf(locale));
    if (related) return related;
  }
  return 'en';
}

export function createTranslator(catalogs: Catalogs, locale: string): Translator {
  const numbers = new Intl.NumberFormat(locale);
  const message = ({ key, values }: Message): string => {
    const template = catalogs[locale]?.[key] ?? catalogs.en[key] ?? key;
    return template.replace(/\{(\w+)\}/g, (placeholder, name: string) => {
      const value = values[name];
      if (value === undefined) return placeholder;
      return typeof value === 'number' ? numbers.format(value) : message(value);
    });
  };
  return { locale, message, number: (value) => numbers.format(value), text: (key, values = {}) => message({ key, values }) };
}

/** The languages for the picker. Each one brings its own name in its file. */
export function listLanguages(catalogs: Catalogs): { locale: string; name: string }[] {
  return Object.entries(catalogs).map(([locale, catalog]) => ({ locale, name: catalog['language.name'] ?? locale }));
}

export function pickText(text: LocalizedText, locale: string): string {
  if (locale === PSEUDO_LOCALE) return lengthen(text.en);
  return text[chooseLocale(Object.keys(text), [locale])] ?? text.en;
}
