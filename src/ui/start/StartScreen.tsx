import { useEffect, useEffectEvent, useRef, useState, type MouseEvent } from 'react';
import type { ClimbScenario, Scenario, SprintScenario, TrainingScenario } from '../../core/scenario/loadScenario';
import type { MessageKey } from '../i18n/translator';
import { useI18n } from '../i18n/useI18n';
import '../screens.css';
import type { ScreenText } from '../screenText';
import { StorageProblem } from '../StorageProblem';
import { Texts } from '../Texts';
import { useTheme } from '../theme/useTheme';
import { useEarlyPressGuard } from '../useEarlyPressGuard';
import { downloadFile } from './downloadFile';
import { exportHistory, importHistory } from './history';
import { menuOf, type MenuItem, type Place, type SettingId } from './menu';
import './menu.css';
import { menuLook, MenuPanel, MenuWater } from './MenuPanel';
import { useStandings, type Standing } from './standings';
import { useMenu } from './useMenu';
import { useSettings } from './useSettings';

/** The words of the wait are painted before a large file holds the page, and heard between two equal reports. */
const waitingMs = 200;
/** How long the water takes to cover the menu: `menu-cover` in menu.css. */
const coverMs = 320;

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
  const { text } = useI18n();
  const settings = useSettings();
  const { read, readAgain, retry } = useStandings(runs, training);
  const [report, setReport] = useState<ScreenText[]>([]);
  const ignoreEarlyPress = useEarlyPressGuard(isReturning);
  const file = useRef<HTMLInputElement>(null);
  const page = useRef<HTMLElement>(null);
  const [leavingTo, setLeavingTo] = useState<Opening | null>(null);
  const isLeaving = leavingTo !== null;
  const hasWater = useTheme().water !== undefined;

  const available = new Set((Object.keys(settings) as SettingId[]).filter((id) => settings[id] !== undefined));
  const root = menuOf({ runs, hasTraining: training !== undefined, last, hasPlayed: played.some((id) => id !== null), settings: available });
  const menu = useMenu({
    root,
    place,
    onPlace,
    page,
    settings,
    played,
    isLeaving,
    onLevel: () => setReport([]),
    onChoose(chosen) {
      if (chosen.kind === 'task') void tasks[chosen.task]();
      else if (chosen.kind !== 'run' && chosen.kind !== 'screen') return;
      else if (hasWater && !menu.isStill) setLeavingTo(chosen);
      else onOpen(chosen);
    },
  });

  const leave = useEffectEvent(onOpen);
  useEffect(() => {
    if (leavingTo === null) return;
    const timer = setTimeout(() => leave(leavingTo), coverMs);
    return () => clearTimeout(timer);
  }, [leavingTo]);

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

  /** A click on the water leaves the keyboard nowhere. */
  const onClick = () => {
    if (document.activeElement === document.body) menu.focusMark();
  };

  const standingOf = (line: MenuItem): Standing | 'waiting' | undefined => {
    const id = line.kind === 'run' ? line.scenario.id : line.kind === 'screen' && line.screen === 'training' ? training?.id : undefined;
    return id === undefined ? undefined : (read?.standings.get(id) ?? 'waiting');
  };
  const standing = standingOf(menu.spot.item);
  return (
    <main
      ref={page}
      className="screen start"
      {...menuLook(menu)}
      onClickCapture={(event: MouseEvent) => ignoreEarlyPress(event)}
      onKeyDown={menu.onKeyDown}
      onClick={onClick}
    >
      {hasWater ? <MenuWater {...{ spot: menu.spot, training, runs }} standings={read?.standings} language={settings.locale} standing={standing === 'waiting' ? undefined : standing} known={read?.known} /> : null}
      <div className="start-main" inert={isLeaving}>
        <MenuPanel
          {...{ menu, settings, standingOf }}
          // Before the list, or it would be under the end of the screen on a small phone.
          problem={read?.failure ? <StorageProblem what="start.recordFailed" failure={read.failure} onRetry={() => { retry(); menu.focusMark(); }} /> : null}
        >
          <p className="prose start-report" role="status">
            <Texts texts={report} />
          </p>
        </MenuPanel>
        <input ref={file} type="file" hidden accept=".json,application/json" aria-label={text('menu.import')} onChange={(event) => void onFile(event.currentTarget)} />
      </div>
      {isLeaving ? <div className="menu-cover" aria-hidden="true" /> : null}
    </main>
  );
}
