import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { useMotion } from '../water/motion';
import { enter, goUp, markOn, spotAt, type Level, type MenuItem, type Place, type SettingId, type Spot } from './menu';
import type { Press } from './MenuList';
import { advance, step, type Setting } from './useSettings';

/** A double click opens one thing. The browser waits longer, and would lose the tap of who knows the way. */
const doubleMs = 300;

interface Options {
  root: Level;
  place: Place;
  onPlace(place: Place): void;
  /** Where the lines are. */
  page: RefObject<HTMLElement | null>;
  settings: Readonly<Record<SettingId, Setting | undefined>>;
  /** The ids of what was played last of each kind. The mark starts on them. */
  played?: readonly (string | null)[];
  /** Nothing works any more, because another screen is coming. */
  isLeaving?: boolean;
  /** On another level. */
  onLevel?(): void;
  /** A line that is not a level nor a setting. */
  onChoose?(item: MenuItem): void;
  /** Goes back from the first level. Without it, there is nothing before that one. */
  onExit?(): void;
}

export interface Menu {
  /** Of the title of the level. */
  titleId: string;
  spot: Spot;
  /** Which way the lines come in. */
  cameFrom: number;
  /** Changes with the level. */
  where: string;
  isSettings: boolean;
  isStill: boolean;
  /** Undefined on the first level of all. */
  goBack: (() => void) | undefined;
  mark(id: string): void;
  open(item: MenuItem, press: Press): void;
  focusMark(): void;
  onKeyDown(event: KeyboardEvent): void;
}

/** How a menu is walked through, wherever it is: on the start, or over a run. */
export function useMenu({ root, place, onPlace, page, settings, played = [], isLeaving = false, onLevel, onChoose, onExit }: Options): Menu {
  const titleId = useId();
  const spot = spotAt(root, place);
  const { level, item, levels } = spot;
  const where = levels.map(({ id }) => id).join('/');
  const isStill = useMotion()[0].pace === 'still';
  const [cameFrom, setCameFrom] = useState(0);

  const markOf = () => page.current?.querySelector<HTMLElement>('[data-marked] .menu-mark');
  const focusMark = () => markOf()?.focus({ preventScroll: true });
  // Not when only the mark moves: the focus is what moved it. A theme can also take the marked line away.
  const markedId = spot.place.join('/');
  useLayoutEffect(() => {
    const mark = page.current?.querySelector<HTMLElement>('[data-marked] .menu-mark');
    if (mark?.contains(document.activeElement)) return;
    mark?.focus({ preventScroll: true });
  }, [page, where, markedId]);
  // The levels are pages for a phone, and another one starts at its top.
  useLayoutEffect(() => {
    (page.current?.closest('dialog') ?? window).scrollTo(0, 0);
  }, [page, where]);

  const goTo = (next: Place, from: 1 | -1) => {
    setCameFrom(from);
    onLevel?.();
    onPlace(next);
  };
  const goBack = levels.length > 1 ? () => goTo(goUp(spot.place), -1) : onExit;

  const openedAt = useRef(-Infinity);
  const open = (chosen: MenuItem, { detail, timeStamp }: Press) => {
    if (detail > 1 && timeStamp - openedAt.current < doubleMs) return;
    openedAt.current = timeStamp;
    if (chosen.kind === 'level') goTo(enter(spotAt(root, markOn(spot.place, chosen.id)), played), 1);
    else if (chosen.kind !== 'setting') {
      if (chosen.kind !== 'task') onPlace(markOn(spot.place, chosen.id));
      onChoose?.(chosen);
    }
  };

  /** Up and down go around the lines, and the sides change a value or go through the levels. */
  const onKeyDown = (event: KeyboardEvent) => {
    const { target, key } = event;
    if (!(target instanceof HTMLElement)) return;
    // Until the next frame, what became inert still has the focus.
    if (isLeaving) return event.preventDefault();
    const isOnMark = target.matches('.menu-mark');
    const setting = isOnMark && item.kind === 'setting' ? settings[item.setting] : undefined;
    const along = { ArrowDown: 1, ArrowUp: -1 }[key];
    const across = { ArrowRight: 1, ArrowLeft: -1 }[key];
    if (along !== undefined) {
      event.preventDefault();
      const lines = [...(page.current?.querySelectorAll<HTMLElement>('.problem button, .menu-mark') ?? [])];
      const at = lines.indexOf(target);
      const next = at === -1 ? markOf() : lines[(at + along + lines.length) % lines.length];
      next?.focus({ preventScroll: true });
      (next?.closest('.menu-row') ?? next)?.scrollIntoView({ block: 'nearest' });
    } else if (across !== undefined) {
      event.preventDefault();
      if (setting !== undefined) step(setting, across === 1 ? 1 : -1);
      else if (event.repeat) return;
      else if (across === -1) goBack?.();
      else if (isOnMark && item.kind === 'level') open(item, event);
    } else if (key === 'Enter' || key === ' ') {
      // Held from the last answer, it would open another run.
      if (event.repeat) event.preventDefault();
      else if (setting?.kind === 'options') {
        event.preventDefault();
        if (setting.isScale !== true) advance(setting);
      }
    }
  };

  return {
    titleId,
    spot,
    cameFrom,
    where,
    isSettings: level.items.every(({ kind }) => kind === 'setting'),
    isStill,
    goBack,
    mark: (id) => id !== item.id && onPlace(markOn(spot.place, id)),
    open,
    focusMark,
    onKeyDown,
  };
}
