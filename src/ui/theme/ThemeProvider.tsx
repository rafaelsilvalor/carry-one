import { useLayoutEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { readThemeId, readTilt, savePageLook, saveThemeId, saveTilt } from '../../storage/settings';
import { applyTheme, colorScheme } from './applyTheme';
import type { Theme } from './format';
import { chooseTheme, wideThemeId } from './loadThemes';
import { chooseTilt, roomForBands } from './tilts';
import { ThemeContext, type ThemeChoice } from './useTheme';

interface Props {
  themes: readonly Theme[];
  children: ReactNode;
}

export function ThemeProvider({ themes, children }: Props) {
  const [id, setId] = useState(readThemeId);
  // Only on opening: another size of the window never changes the theme in the middle of a run.
  const [firstId] = useState(() => (typeof matchMedia === 'function' && readRoom() ? wideThemeId : undefined));
  const [wantedTilt, setWantedTilt] = useState(readTilt);
  const hasRoom = useSyncExternalStore(watchRoom, readRoom, () => false);
  const theme = chooseTheme(themes, id ?? firstId);
  const tilt = theme !== undefined && hasRoom ? chooseTilt(theme, wantedTilt) : undefined;

  // Before the paint, so colors, fonts, bands and effects change at once.
  useLayoutEffect(() => {
    if (theme === undefined) return;
    applyTheme(theme, document.documentElement, tilt);
    savePageLook(colorScheme(theme), theme.colors.bg);
  }, [theme, tilt]);

  const choice = useMemo<ThemeChoice>(
    () => ({
      themes,
      theme,
      setThemeId(next) {
        saveThemeId(next);
        setId(next);
      },
      tilts: (tilt && theme?.shape?.tilts) ?? [],
      tilt,
      setTilt(next) {
        saveTilt(next);
        setWantedTilt(next);
      },
      water: tilt && theme?.shape?.water,
      look: theme && { theme: theme.id, ...(tilt && { tilt }) },
    }),
    [themes, theme, tilt],
  );

  return <ThemeContext value={choice}>{children}</ThemeContext>;
}

function watchRoom(onChange: () => void): () => void {
  const room = matchMedia(roomForBands);
  room.addEventListener('change', onChange);
  return () => room.removeEventListener('change', onChange);
}

function readRoom(): boolean {
  return matchMedia(roomForBands).matches;
}
