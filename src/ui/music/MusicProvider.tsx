import { useCallback, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import { readMusic, saveMusic } from '../../storage/settings';
import { gestures } from '../sound/gestures';
import { createMusicPlayer } from './player';
import { tracks, type TrackName } from './tracks';
import { MusicContext, type Music } from './useMusic';

export function MusicProvider({ children }: { children: ReactNode }) {
  const [choice, setChoice] = useState(readMusic);
  const [player] = useState(() => createMusicPlayer(choice));

  // Before the paint, or a quick first press on the start button would open no audio.
  useLayoutEffect(() => {
    const listening = new AbortController();
    const options = { capture: true, passive: true, signal: listening.signal };
    for (const gesture of gestures) window.addEventListener(gesture, player.unlock, options);
    return () => listening.abort();
  }, [player]);

  useEffect(() => {
    const follow = () => player.setHidden(document.hidden);
    document.addEventListener('visibilitychange', follow);
    return () => document.removeEventListener('visibilitychange', follow);
  }, [player]);

  const play = useCallback((name: TrackName) => player.want(tracks[name]), [player]);
  const music = useMemo<Music>(
    () => ({
      choice,
      play,
      choose(next) {
        saveMusic(next);
        player.choose(next);
        setChoice(next);
      },
    }),
    [choice, play, player],
  );
  return <MusicContext value={music}>{children}</MusicContext>;
}
