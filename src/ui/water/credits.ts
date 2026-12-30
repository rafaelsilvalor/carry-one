import type { MessageKey } from '../i18n/translator';

/** Someone whose open work is in the game that is published. THIRD_PARTY_NOTICES.md has the licenses. */
export interface Credit {
  work: string;
  /** What it is. */
  kind: Extract<MessageKey, `credit.${string}`>;
  author: string;
  address: string;
}

export const credits: readonly Credit[] = [
  { work: 'Archivo', kind: 'credit.font', author: 'Omnibus-Type', address: 'https://github.com/Omnibus-Type/Archivo' },
  { work: 'Big Shoulders', kind: 'credit.font', author: 'Big Shoulders Project', address: 'https://github.com/xotypeco/big_shoulders' },
  { work: 'STIX Two', kind: 'credit.font', author: 'STIX Fonts Project', address: 'https://github.com/stipub/stixfonts' },
  { work: 'React', kind: 'credit.code', author: 'Meta', address: 'https://github.com/facebook/react' },
  { work: 'Zod', kind: 'credit.code', author: 'Colin McDonnell', address: 'https://github.com/colinhacks/zod' },
];

/** Draws every one before it repeats any, and never the same twice in a row. */
export function creditBag(all: readonly Credit[] = credits, random: () => number = Math.random): () => Credit {
  let bag: Credit[] = [];
  let last: Credit | undefined;
  return () => {
    if (bag.length === 0) {
      bag = [...all];
      for (let i = bag.length - 1; i > 0; i--) {
        const other = Math.floor(random() * (i + 1));
        [bag[i], bag[other]] = [bag[other] as Credit, bag[i] as Credit];
      }
      // The next one comes from the end.
      if (bag.length > 1 && bag.at(-1) === last) bag.unshift(bag.pop() as Credit);
    }
    last = bag.pop() as Credit;
    return last;
  };
}
