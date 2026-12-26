import en from '../locales/en.json' with { type: 'json' };
import ptBR from '../locales/pt-BR.json' with { type: 'json' };
import { PSEUDO_LOCALE, withPseudoLocale } from '../src/ui/i18n/pseudoLocale';
import { createTranslator } from '../src/ui/i18n/translator';

const catalogs = withPseudoLocale({ en, 'pt-BR': ptBR });

export const english = createTranslator(catalogs, 'en');
export const portuguese = createTranslator(catalogs, 'pt-BR');
export const longTexts = createTranslator(catalogs, PSEUDO_LOCALE);
