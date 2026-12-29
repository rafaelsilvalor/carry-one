import { useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import { readThemeId, savePageLook, saveThemeId } from '../../storage/settings';
import { applyTheme, colorScheme } from './applyTheme';
import type { Theme } from './format';
import { chooseTheme } from './loadThemes';
import { ThemeContext, type ThemeChoice } from './useTheme';

interface Props {
  themes: readonly Theme[];
  children: ReactNode;
}

export function ThemeProvider({ themes, children }: Props) {
  const [id, setId] = useState(readThemeId);
  const theme = chooseTheme(themes, id ?? undefined);

  // Before the paint, so colors, fonts and effects change at once.
  useLayoutEffect(() => {
    if (theme === undefined) return;
    applyTheme(theme, document.documentElement);
    savePageLook(colorScheme(theme), theme.colors.bg);
  }, [theme]);

  const choice = useMemo<ThemeChoice>(
    () => ({
      themes,
      theme,
      setThemeId(next) {
        saveThemeId(next);
        setId(next);
      },
    }),
    [themes, theme],
  );

  return <ThemeContext value={choice}>{children}</ThemeContext>;
}
