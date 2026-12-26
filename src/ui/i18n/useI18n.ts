import { createContext, use } from 'react';
import type { LocalizedText, Translator } from './translator';

export interface I18n extends Translator {
  languages: { locale: string; name: string }[];
  setLocale(locale: string): void;
  /** The text of a scenario or a theme in the current language. */
  pick(text: LocalizedText): string;
}

export const I18nContext = createContext<I18n | null>(null);

export function useI18n(): I18n {
  const i18n = use(I18nContext);
  if (!i18n) throw new Error('useI18n needs an I18nProvider above it');
  return i18n;
}
