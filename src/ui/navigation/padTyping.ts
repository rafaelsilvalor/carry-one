import { useEffect, useEffectEvent } from 'react';
import type { PadButton } from './pad';

/** What takes the buttons one by one, instead of the arrows, Enter and Escape that they are elsewhere. */
type Typist = (pressed: readonly PadButton[], held: ReadonlySet<PadButton>) => void;

let typist: Typist | null = null;
export const typistNow = (): Typist | null => typist;

/** Every button is for `onChange` while this is on the screen, except the one that leaves. */
export function usePadTyping(onChange: Typist): void {
  const tell = useEffectEvent(onChange);
  useEffect(() => {
    const own: Typist = (pressed, held) => tell(pressed, held);
    typist = own;
    return () => {
      if (typist === own) typist = null;
    };
  }, []);
}
