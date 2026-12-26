import type { Catalogs } from './translator';

/** A fake language with long texts, to find the screens that break. XA is a private-use region. */
export const PSEUDO_LOCALE = 'en-XA';

/** Makes each word at least 40% longer by repeating its last letter. Values and signs stay. */
export function lengthen(text: string): string {
  return text.replace(/\{\w+\}|(\p{L}+)(\s*)/gu, (match: string, word?: string, space = '') =>
    word ? word + word.slice(-1).repeat(Math.ceil(match.length * 0.4)) + space : match,
  );
}

export function withPseudoLocale(catalogs: Catalogs): Catalogs {
  const long = Object.entries(catalogs.en).map(([key, text]) => [key, lengthen(text)] as const);
  return { ...catalogs, [PSEUDO_LOCALE]: Object.fromEntries(long) };
}
