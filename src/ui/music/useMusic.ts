import { createContext, use } from 'react';
import type { MusicChoice } from './player';
import type { TrackName } from './tracks';

export interface Music {
  choice: MusicChoice;
  /** Saves it too. */
  choose(choice: MusicChoice): void;
  /** The track of the screen, until another one asks for its own. The function never changes. */
  play(name: TrackName): void;
}

export const MusicContext = createContext<Music | null>(null);

export function useMusic(): Music {
  const music = use(MusicContext);
  if (!music) throw new Error('useMusic needs a MusicProvider above it');
  return music;
}
