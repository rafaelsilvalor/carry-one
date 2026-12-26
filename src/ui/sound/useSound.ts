import { createContext, use } from 'react';
import type { SoundName } from '../theme/format';

export interface Sound {
  isOn: boolean;
  /** Saves the choice too. */
  setOn(isOn: boolean): void;
  /** Plays a sound of the theme, or nothing when it is off. The function stays the same when `isOn` changes. */
  play(name: SoundName): void;
}

export const SoundContext = createContext<Sound | null>(null);

export function useSound(): Sound {
  const sound = use(SoundContext);
  if (!sound) throw new Error('useSound needs a SoundProvider above it');
  return sound;
}
