import { createContext, use } from 'react';
import type { Look } from '../../storage/answerFormat';
import type { Theme, WaterColors } from './format';
import type { Tilt } from './tilts';

export interface ThemeChoice {
  /** The valid ones, in the order of their files. */
  themes: readonly Theme[];
  /** The one in use. Undefined only without any theme. */
  theme: Theme | undefined;
  /** Saves the choice too. */
  setThemeId(id: string): void;
  /** Empty when no band is drawn: a theme without a shape, or a small screen. */
  tilts: readonly Tilt[];
  /** The one on the screen. Undefined when there is none to choose. */
  tilt: Tilt | undefined;
  /** Saves the choice too. */
  setTilt(tilt: string): void;
  /** Undefined when none is drawn, as with `tilts`. */
  water: WaterColors | undefined;
  /** What a run that starts now keeps. Undefined only without any theme. */
  look: Look | undefined;
}

export const ThemeContext = createContext<ThemeChoice | null>(null);

export function useTheme(): ThemeChoice {
  const choice = use(ThemeContext);
  if (!choice) throw new Error('useTheme needs a ThemeProvider above it');
  return choice;
}
