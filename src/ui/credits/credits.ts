import type { MessageKey } from '../i18n/translator';

/** Someone whose open work is in the game that is published. THIRD_PARTY_NOTICES.md says the same, and tests/credits.test.ts checks it. */
export interface Credit {
  work: string;
  /** What it is. */
  kind: Extract<MessageKey, 'credit.code' | 'credit.font' | 'credit.music'>;
  author: string;
  /** Who is in it by invitation. */
  guests?: string;
  address: string;
  license: { name: string; address: string };
  /** What the game changed in it. */
  change?: Extract<MessageKey, `credit.change${string}`>;
  /** In seconds: how much of a music is here. */
  excerpt?: number;
}

const ccBy = (version: '3.0' | '4.0') => ({ name: `CC BY ${version}`, address: `https://creativecommons.org/licenses/by/${version}/` });
const ofl = { name: 'SIL OFL 1.1', address: 'https://openfontlicense.org/open-font-license-official-text/' };

export const credits: readonly Credit[] = [
  { work: 'Sailor Vee', kind: 'credit.music', author: 'Shane Ivers', address: 'https://www.silvermansound.com/free-music/sailor-vee', license: ccBy('4.0'), change: 'credit.changeStart', excerpt: 131 },
  { work: 'Move Like This', kind: 'credit.music', author: 'spinningmerkaba',
    guests: 'Snowflake, Alex Beroza, Texas Radio Fish', address: 'https://ccmixter.org/files/jlbrock44/33397', license: ccBy('3.0'), change: 'credit.changeInstrumental', excerpt: 151 },
  { work: 'Dig Daggity Dog', kind: 'credit.music', author: 'spinningmerkaba', address: 'https://ccmixter.org/files/jlbrock44/34664', license: ccBy('3.0'), change: 'credit.changeStart', excerpt: 133 },
  { work: 'Night Jazz', kind: 'credit.music', author: 'Ketsa', address: 'https://freemusicarchive.org/music/Ketsa/cc-by-free-to-use-for-anything/night-jazz/', license: ccBy('4.0'), change: 'credit.changeStart', excerpt: 121 },
  { work: 'Whitecube plan', kind: 'credit.music', author: 'bigbonobo_combo',
    guests: 'SackJo22, Mauro Durão, Daniel Cambier, Janett Guruge', address: 'https://ccmixter.org/files/bigbonobo_combo/24080', license: ccBy('3.0'), change: 'credit.changeMiddle', excerpt: 74 },
  { work: 'Archivo', kind: 'credit.font', author: 'Omnibus-Type', address: 'https://github.com/Omnibus-Type/Archivo', license: ofl, change: 'credit.changeFont' },
  { work: 'Big Shoulders', kind: 'credit.font', author: 'Big Shoulders Project', address: 'https://github.com/xotypeco/big_shoulders', license: ofl },
  { work: 'STIX Two', kind: 'credit.font', author: 'STIX Fonts Project', address: 'https://github.com/stipub/stixfonts', license: ofl, change: 'credit.changeFont' },
  { work: 'React', kind: 'credit.code', author: 'Meta', address: 'https://github.com/facebook/react', license: { name: 'MIT', address: 'https://github.com/facebook/react/blob/main/LICENSE' } },
  { work: 'Zod', kind: 'credit.code', author: 'Colin McDonnell', address: 'https://github.com/colinhacks/zod', license: { name: 'MIT', address: 'https://github.com/colinhacks/zod/blob/main/LICENSE' } },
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
