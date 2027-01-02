import { useEffect, useEffectEvent, useId, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type CSSProperties, type KeyboardEvent, type MouseEvent } from 'react';
import type { ClimbScenario, Scenario, SprintScenario, TrainingScenario } from '../../core/scenario/loadScenario';
import type { MessageKey } from '../i18n/translator';
import { useI18n } from '../i18n/useI18n';
import { PadCross, PadGlyph } from '../navigation/PadGlyph';
import { usePadInUse } from '../navigation/padInUse';
import '../screens.css';
import type { ScreenText } from '../screenText';
import { StorageProblem } from '../StorageProblem';
import { Texts } from '../Texts';
import { useTheme } from '../theme/useTheme';
import { useEarlyPressGuard } from '../useEarlyPressGuard';
import { useMotion } from '../water/motion';
import { Water, WaterEdge } from '../water/Water';
import { downloadFile } from './downloadFile';
import { exportHistory, importHistory } from './history';
import { enter, goUp, markOn, menuOf, spotAt, type MenuItem, type Place, type SettingId, type Spot } from './menu';
import './menu.css';
import { MenuList, type Press } from './MenuList';
import { MenuScene } from './MenuScene';
import { useStandings, type Standing } from './standings';
import { advance, step, useSettings } from './useSettings';

/** The words of the wait are painted before a large file holds the page, and heard between two equal reports. */
const waitingMs = 200;
/** How long the water takes to cover the menu: `menu-cover` in menu.css. */
const coverMs = 320;

/** A double click opens one thing. The browser waits longer, and would lose the tap of who knows the way. */
const doubleMs = 300;

/** What the menu leads to. */
export type Opening = Extract<MenuItem, { kind: 'run' | 'screen' }>;

interface Props {
  /** What can set a record. */
  runs: readonly (ClimbScenario | SprintScenario)[];
  /** Undefined when the game has none. */
  training: TrainingScenario | undefined;
  /** What was played last, or what the first visit plays. */
  last: Scenario;
  /** The ids of what was played last of each kind. The mark starts on them. */
  played: readonly (string | null)[];
  /** It stays with the game, so coming back from another screen is coming back to the same line. */
  place: Place;
  onPlace(place: Place): void;
  /** From another screen, whose last press may still be coming. */
  isReturning: boolean;
  onOpen(opening: Opening): void;
}

/** The menus of the game, one level at a time. What they have is the list in menu.ts. */
export function StartScreen({ runs, training, last, played, place, onPlace, isReturning, onOpen }: Props) {
  const { text, pick } = useI18n();
  const titleId = useId();
  const settings = useSettings();
  const { read, readAgain, retry } = useStandings(runs, training);
  const [report, setReport] = useState<ScreenText[]>([]);
  const ignoreEarlyPress = useEarlyPressGuard(isReturning);
  const file = useRef<HTMLInputElement>(null);
  const page = useRef<HTMLElement>(null);
  const [leavingTo, setLeavingTo] = useState<Opening | null>(null);
  const isLeaving = leavingTo !== null;
  const hasWater = useTheme().water !== undefined;
  const isStill = useMotion()[0].pace === 'still';

  const available = new Set((Object.keys(settings) as SettingId[]).filter((id) => settings[id] !== undefined));
  const root = menuOf({ runs, hasTraining: training !== undefined, last, hasPlayed: played.some((id) => id !== null), settings: available });
  const spot = spotAt(root, place);
  const { level, item, levels } = spot;
  const where = levels.map(({ id }) => id).join('/');
  const isSettings = level.items.every(({ kind }) => kind === 'setting');
  /** Which way the lines come in. */
  const [cameFrom, setCameFrom] = useState(0);

  const markOf = () => page.current?.querySelector<HTMLElement>('[data-marked] .menu-mark');
  // Not when only the mark moves: the focus is what moved it. A theme can also take the marked line away.
  const markedId = spot.place.join('/');
  useLayoutEffect(() => {
    const mark = markOf();
    if (mark?.contains(document.activeElement)) return;
    mark?.focus({ preventScroll: true });
  }, [where, markedId]);
  // The levels are pages for a phone, and another one starts at its top.
  useLayoutEffect(() => {
    scrollTo(0, 0);
  }, [where]);

  const leave = useEffectEvent(onOpen);
  useEffect(() => {
    if (leavingTo === null) return;
    const timer = setTimeout(() => leave(leavingTo), coverMs);
    return () => clearTimeout(timer);
  }, [leavingTo]);

  const goTo = (next: Place, from: 1 | -1) => {
    setCameFrom(from);
    setReport([]);
    onPlace(next);
  };

  const showWaiting = (key: MessageKey) => {
    setReport([{ key }]);
    return new Promise((resolve) => setTimeout(resolve, waitingMs));
  };

  const onFile = async (input: HTMLInputElement) => {
    const [picked] = input.files ?? [];
    if (picked === undefined) return;
    await showWaiting('history.importing');
    const { report: outcome, mayLose } = await importHistory(picked);
    setReport(outcome);
    // The same file, once corrected, can be chosen again.
    input.value = '';
    readAgain();
    if (await mayLose) {
      setReport((current) => (current === outcome ? [...outcome, { key: 'storage.mayLose' }] : current));
    }
  };

  const tasks = {
    /** The browser only opens its window for a key, a click or a touch, and never for a pad. */
    import() {
      if (navigator.userActivation?.isActive === false) setReport([{ key: 'history.importByHand' }]);
      else file.current?.click();
    },
    async export() {
      await showWaiting('history.exporting');
      setReport(await exportHistory(downloadFile));
    },
  };

  const openedAt = useRef(-Infinity);
  const open = (chosen: MenuItem, { detail, timeStamp }: Press) => {
    if (detail > 1 && timeStamp - openedAt.current < doubleMs) return;
    openedAt.current = timeStamp;
    if (chosen.kind === 'level') goTo(enter(spotAt(root, markOn(spot.place, chosen.id)), played), 1);
    else if (chosen.kind === 'task') void tasks[chosen.task]();
    else if (chosen.kind !== 'setting') {
      onPlace(markOn(spot.place, chosen.id));
      if (hasWater && !isStill) setLeavingTo(chosen);
      else onOpen(chosen);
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
      else if (across === -1 && levels.length > 1) goTo(goUp(spot.place), -1);
      else if (across === 1 && isOnMark && item.kind === 'level') open(item, event);
    } else if (key === 'Enter' || key === ' ') {
      // Held from the last answer, it would open another run.
      if (event.repeat) event.preventDefault();
      else if (setting?.kind === 'options') {
        event.preventDefault();
        if (setting.isScale !== true) advance(setting);
      }
    }
  };

  /** A click on the water leaves the keyboard nowhere. */
  const onClick = () => {
    if (document.activeElement === document.body) markOf()?.focus({ preventScroll: true });
  };

  const standingOf = (line: MenuItem): Standing | 'waiting' | undefined => {
    const id = line.kind === 'run' ? line.scenario.id : line.kind === 'screen' && line.screen === 'training' ? training?.id : undefined;
    return id === undefined ? undefined : (read?.standings.get(id) ?? 'waiting');
  };
  const standing = standingOf(item);
  const title = typeof level.name === 'string' ? text(level.name) : pick(level.name);

  return (
    <main
      ref={page}
      className="screen start"
      data-still={isStill ? '' : undefined}
      data-values={isSettings ? '' : undefined}
      data-deep={levels.length > 1 ? '' : undefined}
      onClickCapture={(event: MouseEvent) => ignoreEarlyPress(event)}
      onKeyDown={onKeyDown}
      onClick={onClick}
    >
      {hasWater ? <Menu {...{ spot, training, runs }} standings={read?.standings} language={settings.locale} standing={standing === 'waiting' ? undefined : standing} known={read?.known} /> : null}
      <div className="start-main" inert={isLeaving}>
        <div className="menu-path">
          {levels.length > 1 ? (
            <button type="button" data-back onClick={() => goTo(goUp(spot.place), -1)}>
              <svg viewBox="0 0 10 12" width="0.7em" height="0.85em" fill="currentColor" aria-hidden="true">
                <path d="M10 0L0 6l10 6z" />
              </svg>{' '}
              {text('menu.back')}
            </button>
          ) : null}
        </div>
        <h1 id={titleId} translate={levels.length > 1 ? undefined : 'no'} style={{ '--length': title.length } as CSSProperties}>
          {title}
        </h1>
        {/* Before the list, or it would be under the end of the screen on a small phone. */}
        {read?.failure ? <StorageProblem what="start.recordFailed" failure={read.failure} onRetry={() => { retry(); markOf()?.focus({ preventScroll: true }); }} /> : null}
        <div key={where} className="menu-level" style={{ '--from': cameFrom } as CSSProperties}>
          <MenuList {...{ spot, settings, standingOf, titleId }} onMark={(id) => id !== item.id && onPlace(markOn(spot.place, id))} onOpen={open} />
        </div>
        <p className="prose start-report" role="status">
          <Texts texts={report} />
        </p>
        <Keys isSettings={isSettings} isDeep={levels.length > 1} />
        <input ref={file} type="file" hidden accept=".json,application/json" aria-label={text('menu.import')} onChange={(event) => void onFile(event.currentTarget)} />
      </div>
      {isLeaving ? <div className="menu-cover" aria-hidden="true" /> : null}
    </main>
  );
}

type MenuProps = { spot: Spot } & Omit<ComponentProps<typeof MenuScene>, 'item'>;

/** The water of the menu, its edge and the drawing of the marked line. */
function Menu({ spot: { item, place }, ...scene }: MenuProps) {
  const choice = place.join('/');
  // Another choice sends another ring.
  const splash = useMemo(() => ({ power: 0.5, choice }), [choice]);
  return (
    <>
      <Water hasCredits isOpen streak={2} splash={splash} />
      <WaterEdge />
      <MenuScene key={choice} item={item} {...scene} />
    </>
  );
}

/** Drawn, because each font of a theme has arrows of another size, or none. */
function Arrows({ isUp = false }: { isUp?: boolean }) {
  return (
    <svg viewBox="0 0 22 12" width="1.65em" height="0.9em" fill="currentColor">
      <path d={isUp ? 'M0 10l5-8 5 8zM12 2l5 8 5-8z' : 'M9 1L1 6l8 5zM13 1l8 5-8 5z'} />
    </svg>
  );
}

/** Which keys do what, or which buttons of the pad, always in the same place. */
function Keys({ isSettings, isDeep }: { isSettings: boolean; isDeep: boolean }) {
  const { text } = useI18n();
  const isPad = usePadInUse();
  return (
    <p className="menu-keys" aria-hidden="true">
      <span>
        {isPad ? (
          <PadCross along="y" />
        ) : (
          <kbd>
            <Arrows isUp />
          </kbd>
        )}{' '}
        {text('menu.move')}
      </span>
      <span>
        {!isPad ? <kbd>{isSettings ? <Arrows /> : 'Enter'}</kbd> : isSettings ? <PadCross along="x" /> : <PadGlyph button="a" />} {text(isSettings ? 'menu.change' : 'menu.enter')}
      </span>
      {isDeep ? (
        <span>
          {isPad ? <PadGlyph button="b" /> : <kbd>Esc</kbd>} {text('menu.back')}
        </span>
      ) : null}
    </p>
  );
}
