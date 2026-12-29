import { createContext, use } from 'react';
import type { Theme } from './format';

export interface ThemeChoice {
  /** The valid ones, in the order of their files. */
  themes: readonly Theme[];
  /** The one in use. Undefined only without any theme. */
  theme: Theme | undefined;
  /** Saves the choice too. */
  setThemeId(id: string): void;
}

export const ThemeContext = createContext<ThemeChoice | null>(null);

export function useTheme(): ThemeChoice {
  const choice = use(ThemeContext);
  if (!choice) throw new Error('useTheme needs a ThemeProvider above it');
  return choice;
}
