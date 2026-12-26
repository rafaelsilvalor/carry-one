import { useCallback, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import { readSoundOn, saveSoundOn } from '../../storage/settings';
import type { SoundName, Theme } from '../theme/format';
import { createSoundPlayer } from './player';
import { SoundContext, type Sound } from './useSound';

/** Not pointerdown: for a finger, the browser only counts the gesture when it lifts. */
const gestures = ['pointerup', 'touchend', 'click', 'keydown'] as const;

interface Props {
  /** The sounds of the theme in use. Undefined, without any theme, is silence. */
  sounds: Theme['sounds'] | undefined;
  children: ReactNode;
}

export function SoundProvider({ sounds, children }: Props) {
  const [isOn, setIsOn] = useState(readSoundOn);
  const [player] = useState(() => createSoundPlayer(isOn));

  // Before the paint, or a quick first press on the start button would open no audio.
  useLayoutEffect(() => {
    const listening = new AbortController();
    const options = { capture: true, passive: true, signal: listening.signal };
    for (const gesture of gestures) window.addEventListener(gesture, player.unlock, options);
    return () => listening.abort();
  }, [player]);

  const play = useCallback((name: SoundName) => player.play(sounds?.[name] ?? []), [player, sounds]);
  const sound = useMemo<Sound>(
    () => ({
      isOn,
      play,
      setOn(next) {
        saveSoundOn(next);
        player.setOn(next);
        setIsOn(next);
      },
    }),
    [isOn, play, player],
  );

  return <SoundContext value={sound}>{children}</SoundContext>;
}
