import { useEffect } from 'react';
import { goBack, move, press } from './move';
import type { Direction } from './nearest';
import { heldButtons, readPads, type PadButton, type PadPress, type PadState } from './pad';
import { PadHints } from './PadHints';
import { setPadConnected, setPadInUse } from './padInUse';
import { typistNow } from './padTyping';

const arrows: Record<string, Direction | undefined> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };

/** By place on the keyboard and not by letter, so they are together in any layout. */
const letters: Record<string, Direction | undefined> = { KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' };

const keyOf: Record<PadPress, string> = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', choose: 'Enter', back: 'Escape' };

/**
 * Walks through the game as in a game: arrows, WASD or a gamepad, on every screen. WASD and the pad are told as the
 * arrows, Enter and Escape, so a screen with keys of its own needs to know only those: docs/adr/0037.
 * On the screen it is only the buttons of the pad, for who uses one.
 */
export function Navigation() {
  usePad();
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
  return <PadHints />;
}

/** Only what no screen used. */
function onKeyDown(event: KeyboardEvent): void {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
  const arrow = arrows[event.key];
  if (arrow !== undefined) {
    // With nothing on that side it scrolls the page, as in any browser. A field would take the key for itself.
    const isField = event.target instanceof HTMLSelectElement || event.target instanceof HTMLInputElement;
    const hasMoved = move(arrow);
    if (hasMoved || isField) event.preventDefault();
    if (!hasMoved && isField && event.isTrusted) scroll(event.key);
    return;
  }
  const letter = letters[event.code];
  if (letter !== undefined) {
    tell(keyOf[letter], event.repeat);
    event.preventDefault();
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

/** The same path as a key of the keyboard. */
function tell(key: string, repeat: boolean): void {
  const target = document.activeElement ?? document.body;
  const isFree = target.dispatchEvent(new KeyboardEvent('keydown', { key, code: key, repeat, bubbles: true, cancelable: true }));
  // Told keys have no effect of the browser.
  if (isFree) scroll(key);
}

function scroll(key: string): void {
  const by = { ArrowUp: -1, ArrowDown: 1 }[key];
  if (by !== undefined && document.querySelector('.run') === null) scrollBy({ top: by * innerHeight * 0.4 });
}

/** Reads the pads while there is one, because the browser does not tell when a button is pressed. */
function usePad(): void {
  useEffect(() => {
    if (typeof navigator.getGamepads !== 'function') return;
    let frame = 0;
    let state: PadState | null = null;
    let held: ReadonlySet<PadButton> | null = null;
    const read = () => {
      const pads = navigator.getGamepads().filter((pad) => pad !== null && pad.connected) as Gamepad[];
      if (pads.length === 0) {
        frame = 0;
        state = held = null;
        setPadInUse(false);
        setPadConnected(false);
        return;
      }
      frame = requestAnimationFrame(read);
      setPadConnected(true);
      // Behind another window, the pad is for that one.
      if (!document.hasFocus()) {
        state = held = null;
        return;
      }
      const { presses, isRepeat, state: next } = readPads(state, pads, performance.now());
      state = next;
      // What was down before the first reading was meant for something else, as in `readPads`.
      const before = held;
      const nowHeld = heldButtons(before ?? new Set(), pads);
      held = nowHeld;
      const pressed = before === null ? [] : [...nowHeld].filter((button) => !before.has(button));
      if (presses.length > 0 || pressed.length > 0) setPadInUse(true);
      // Every button types there, so another one leaves.
      if (pressed.includes('menu') && document.querySelector('.run') !== null) return tell('Escape', false);
      const type = typistNow();
      if (type === null) for (const one of presses) tell(keyOf[one], isRepeat);
      else if (before !== null && (pressed.length > 0 || nowHeld.size !== before.size)) type(pressed, nowHeld);
    };
    const start = () => {
      if (frame === 0) read();
    };
    /** Real ones: what the pad tells is not trusted. */
    const onOther = ({ isTrusted }: Event) => {
      if (isTrusted) setPadInUse(false);
    };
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
}
