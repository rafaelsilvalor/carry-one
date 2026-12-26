import { useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import { readLocale, saveLocale } from '../../storage/settings';
import { catalogs as gameCatalogs } from './catalogs';
import { chooseLocale, createTranslator, listLanguages, pickText } from './translator';
import { I18nContext, type I18n } from './useI18n';

interface Props {
  catalogs?: typeof gameCatalogs;
  /** Wins over the saved choice and the browser. */
  initialLocale?: string;
  children: ReactNode;
}

function wantedLocales(initialLocale: string | undefined): string[] {
  return [initialLocale, readLocale(), ...navigator.languages].filter((locale) => typeof locale === 'string');
}

export function I18nProvider({ catalogs = gameCatalogs, initialLocale, children }: Props) {
  const [locale, setLocale] = useState(() => chooseLocale(Object.keys(catalogs), wantedLocales(initialLocale)));

  useLayoutEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const i18n = useMemo<I18n>(
    () => ({
      ...createTranslator(catalogs, locale),
      languages: listLanguages(catalogs),
      pick: (text) => pickText(text, locale),
      setLocale(next) {
        saveLocale(next);
        setLocale(next);
      },
    }),
    [catalogs, locale],
  );

  return <I18nContext value={i18n}>{children}</I18nContext>;
}
