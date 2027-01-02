import { useMemo, type ComponentProps, type CSSProperties, type ReactNode } from 'react';
import { useI18n } from '../i18n/useI18n';
import { PadCross, PadGlyph } from '../navigation/PadGlyph';
import { usePadInUse } from '../navigation/padInUse';
import '../screens.css';
import { Water, WaterEdge } from '../water/Water';
import type { Spot } from './menu';
import './menu.css';
import { MenuList } from './MenuList';
import { MenuScene } from './MenuScene';
import type { Menu } from './useMenu';

/** For the element with the class `start`, around the panel: how menu.css knows what is on it. */
export const menuLook = ({ isStill, isSettings, goBack }: Menu) => ({
  'data-still': isStill ? '' : undefined,
  'data-values': isSettings ? '' : undefined,
  'data-deep': goBack === undefined ? undefined : '',
});

type ListProps = ComponentProps<typeof MenuList>;
interface PanelProps extends Pick<ListProps, 'settings'>, Partial<Pick<ListProps, 'standingOf'>> {
  menu: Menu;
  /** Beside the way back, on every level. */
  notice?: ReactNode;
  /** Over the lines. */
  problem?: ReactNode;
  /** Under the lines. */
  children?: ReactNode;
}

const noStanding = () => undefined;

/** What is inside the panel of a menu: the way back, the title, the lines and the keys. */
export function MenuPanel({ menu, settings, standingOf = noStanding, notice, problem, children }: PanelProps) {
  const { text, pick } = useI18n();
  const { spot, goBack, isSettings, titleId } = menu;
  const { name } = spot.level;
  const title = typeof name === 'string' ? text(name) : pick(name);
  const isDeep = goBack !== undefined;
  return (
    <>
      <div className="menu-path">
        {isDeep ? (
          <button type="button" data-back onClick={goBack}>
            <svg viewBox="0 0 10 12" width="0.7em" height="0.85em" fill="currentColor" aria-hidden="true">
              <path d="M10 0L0 6l10 6z" />
            </svg>{' '}
            {text('menu.back')}
          </button>
        ) : null}
        {notice}
      </div>
      <h1 id={titleId} translate={isDeep ? undefined : 'no'} style={{ '--length': title.length } as CSSProperties}>
        {title}
      </h1>
      {problem}
      <div key={menu.where} className="menu-level" style={{ '--from': menu.cameFrom } as CSSProperties}>
        <MenuList {...{ spot, settings, standingOf, titleId }} onMark={menu.mark} onOpen={menu.open} />
      </div>
      {children}
      <Keys {...{ isSettings, isDeep }} />
    </>
  );
}

type WaterProps = { spot: Spot } & Omit<ComponentProps<typeof MenuScene>, 'item'>;

/** The water of the menu, its edge and the drawing of the marked line. */
export function MenuWater({ spot: { item, place }, ...scene }: WaterProps) {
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
