import { useEffect, useState } from 'react';
import { useI18n } from '../i18n/useI18n';
import { goBack, move, press } from './move';
import './navigation.css';
import type { Direction } from './nearest';
import { readPads, type PadPress, type PadState } from './pad';

/** By place on the keyboard and not by letter, so they are together in any layout. */
const directionOf: Record<string, Direction | undefined> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
};

const keyOf: Record<PadPress, string> = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', choose: 'Enter', back: 'Escape' };

/**
 * Walks through the game as in a game: arrows, WASD or a gamepad, on every screen. WASD and the pad are told as the
 * arrows, Enter and Escape, so a screen with keys of its own needs to know only those: docs/adr/0037.
 * On the screen it is only the buttons of the pad, for who uses one.
 */
export function Navigation() {
  const { text } = useI18n();
  const isPadInUse = usePad();
  useEffect(() => {
    // Goes to the end of the line on each key: a run that opened later also listens to the window, and comes first.
    const comeLast = () => {
      window.removeEventListener('keydown', onKeyDown);
      window.addEventListener('keydown', onKeyDown);
    };
    window.addEventListener('keydown', comeLast, true);
    return () => {
      window.removeEventListener('keydown', comeLast, true);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);
  if (!isPadInUse) return null;
  return (
    <p className="pad-hints" aria-hidden="true">
      <span>
        <kbd>A</kbd> {text('pad.choose')}
      </span>
      <span className="pad-back">
        <kbd>B</kbd> {text('pad.back')}
      </span>
    </p>
  );
}

/** Only what no screen used. */
function onKeyDown(event: KeyboardEvent): void {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
  const direction = directionOf[event.code];
  if (direction !== undefined) {
    const isLetter = event.code.startsWith('Key');
    const isDone = isLetter ? !tell(keyOf[direction], event.repeat) : move(direction);
    // With nothing on that side, the arrow scrolls the page, as in any browser.
    if (isDone || isLetter || event.target instanceof HTMLSelectElement || event.target instanceof HTMLInputElement) event.preventDefault();
    return;
  }
  if (event.repeat) return;
  // The browser closes a dialog by itself, but not when the key is told by the pad.
  if (event.key === 'Escape' && (!event.isTrusted || document.querySelector('dialog[open]') === null)) {
    if (goBack()) event.preventDefault();
  } else if (event.key === 'Enter' && (!event.isTrusted || isCheckbox(event.target))) {
    event.preventDefault();
    press(event.target instanceof Element ? event.target : null);
  }
}

const isCheckbox = (target: EventTarget | null) => target instanceof HTMLInputElement && target.type === 'checkbox';

/** The same path as a key of the keyboard. False when someone used it. */
function tell(key: string, repeat = false): boolean {
  const target = document.activeElement ?? document.body;
  const isFree = target.dispatchEvent(new KeyboardEvent('keydown', { key, code: key, repeat, bubbles: true, cancelable: true }));
  // Told keys have no effect of the browser, so the page is scrolled here.
  const by = { ArrowUp: -1, ArrowDown: 1 }[key];
  if (isFree && by !== undefined && document.querySelector('.run') === null) scrollBy({ top: by * innerHeight * 0.4 });
  return isFree;
}

/** Reads the pads while there is one, because the browser does not tell when a button is pressed. */
function usePad(): boolean {
  const [isInUse, setInUse] = useState(false);
  useEffect(() => {
    if (typeof navigator.getGamepads !== 'function') return;
    let frame = 0;
    let state: PadState | null = null;
    const read = () => {
      const pads = navigator.getGamepads().filter((pad) => pad !== null && pad.connected) as Gamepad[];
      if (pads.length === 0) {
        frame = 0;
        state = null;
        setInUse(false);
        return;
      }
      frame = requestAnimationFrame(read);
      const { presses, isRepeat, state: next } = readPads(state, pads, performance.now());
      state = next;
      if (presses.length > 0) setInUse(true);
      for (const one of presses) tell(keyOf[one], isRepeat);
    };
    const start = () => {
      if (frame === 0) read();
    };
    /** Real ones: what the pad tells is not trusted. */
    const onOther = ({ isTrusted }: Event) => isTrusted && setInUse(false);
    start();
    window.addEventListener('gamepadconnected', start);
    window.addEventListener('keydown', onOther, true);
    window.addEventListener('pointerdown', onOther, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('gamepadconnected', start);
      window.removeEventListener('keydown', onOther, true);
      window.removeEventListener('pointerdown', onOther, true);
    };
  }, []);
  return isInUse;
}
