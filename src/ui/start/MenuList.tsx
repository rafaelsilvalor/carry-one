import { useId, type CSSProperties, type MouseEvent } from 'react';
import { useI18n } from '../i18n/useI18n';
import { Digits } from '../run/Digits';
import type { MenuItem, SettingId, Spot, Words } from './menu';
import type { Standing } from './standings';
import { advance, step, type Setting } from './useSettings';

/** The count of the click, which is zero for a key, and when it was. */
export type Press = Pick<MouseEvent, 'detail' | 'timeStamp'>;

interface Props {
  spot: Spot;
  settings: Readonly<Record<SettingId, Setting | undefined>>;
  /** The record or the level that the line has to say. `waiting` keeps its place until it is read. */
  standingOf(item: MenuItem): Standing | 'waiting' | undefined;
  /** The id of the title, which says where these lines are. */
  titleId: string;
  onMark(id: string): void;
  onOpen(item: MenuItem, press: Press): void;
}

/**
 * The lines of one level. Each one has one element with `menu-mark`, which takes the focus and is where the band is.
 * It covers the line and has no words inside: its name is only the name, and the rest is its description.
 */
export function MenuList({ spot: { level, at }, settings, standingOf, titleId, onMark, onOpen }: Props) {
  const { text, pick } = useI18n();
  const id = useId();
  const say = (words: Words) => (typeof words === 'string' ? text(words) : pick(words));
  const aboutOf = (item: MenuItem) =>
    item.kind !== 'run' || item.id === item.scenario.id
      ? say(item.about)
      : `${item.scenario.run === 'sprint' ? `${text('sprint.title')}: ` : ''}${pick(item.scenario.name)}. ${say(item.about)}`;

  return (
    <div className="menu-list" role="group" aria-labelledby={titleId} style={{ '--at': at } as CSSProperties}>
      {level.items.map((item, i) => {
        const line = `${id}-${item.id}`;
        const name = say(item.name);
        const setting = item.kind === 'setting' ? settings[item.setting] : undefined;
        const standing = standingOf(item);
        const shared = {
          className: 'menu-mark',
          // The line is too long to be the name.
          'aria-labelledby': `${line}-name`,
          'aria-describedby': `${line}-about${standing === undefined ? '' : ` ${line}-standing`}`,
          onFocus: () => onMark(item.id),
        };
        return (
          <div
            key={item.id}
            className="menu-row"
            data-id={item.id}
            data-marked={i === at || undefined}
            style={{ '--i': i } as CSSProperties}
            onPointerMove={(event) => i !== at && event.pointerType === 'mouse' && markOf(event)}
            // A finger marks when it leaves. Before that, the lines would move under it and the click would be lost.
            onMouseDown={(event) => i !== at && event.preventDefault()}
            onClickCapture={markOf}
          >
            {setting === undefined ? (
              <button {...shared} type="button" onClick={(event) => onOpen(item, event)} />
            ) : setting.kind === 'switch' ? (
              <button {...shared} type="button" role="switch" aria-checked={setting.isOn} onClick={() => advance(setting)} />
            ) : (
              <Slider {...{ setting, shared }} />
            )}
            <span className="menu-name" id={`${line}-name`} style={{ '--length': name.length } as CSSProperties}>
              {name}
            </span>
            <span className="prose menu-about" id={`${line}-about`}>
              {aboutOf(item)}
            </span>
            {standing === undefined ? null : (
              <span className="menu-standing" id={`${line}-standing`}>
                {standing === 'waiting' ? null : <StandingOf {...standing} />}
              </span>
            )}
            {setting?.kind === 'switch' ? <Sides {...{ setting }} /> : setting?.kind === 'options' ? <Options {...{ setting, name }} /> : null}
          </div>
        );
      })}
      <span className="menu-bar" aria-hidden="true" />
    </div>
  );
}

type Options = Extract<Setting, { kind: 'options' }>;
type Switch = Extract<Setting, { kind: 'switch' }>;

const nowOf = ({ options, value }: Options) => options.findIndex(({ id }) => id === value);

/** For who listens. Who sees has one value between two arrows. */
function Slider({ setting, shared }: { setting: Options; shared: object }) {
  const { options, isScale } = setting;
  const at = nowOf(setting);
  return (
    <div
      {...shared}
      role="slider"
      tabIndex={0}
      aria-valuemin={0}
      aria-valuemax={options.length - 1}
      aria-valuenow={at}
      aria-valuetext={options[at]?.name}
      onClick={() => !isScale && advance(setting)}
    />
  );
}

function Options({ setting, name }: { setting: Options; name: string }) {
  const { text } = useI18n();
  const { options, isScale } = setting;
  const at = nowOf(setting);
  const now = options[at];
  const arrow = (by: 1 | -1) => (
    <button
      type="button"
      // The keys change it from the line itself.
      tabIndex={-1}
      aria-label={text(by === 1 ? 'menu.next' : 'menu.previous').replace('{name}', name)}
      aria-disabled={(isScale && options[at + by] === undefined) || undefined}
      onClick={() => step(setting, by)}
    >
      <svg viewBox="0 0 10 12" width="0.8em" height="1em" fill="currentColor" aria-hidden="true">
        <path d={by === 1 ? 'M0 0l10 6-10 6z' : 'M10 0L0 6l10 6z'} />
      </svg>
    </button>
  );
  return (
    <span className="menu-value">
      {arrow(-1)}
      <span className="menu-now" lang={now?.lang} aria-hidden="true">
        {now?.name}
      </span>
      {arrow(1)}
    </span>
  );
}

/** A click on one side chooses it. The rest of the line changes to the other one. */
function Sides({ setting }: { setting: Switch }) {
  const { text } = useI18n();
  return (
    <span className="menu-value" data-on={setting.isOn} aria-hidden="true">
      <span data-side="on" onClick={() => setting.set(true)}>
        {text('menu.on')}
      </span>
      <span data-side="off" onClick={() => setting.set(false)}>
        {text('menu.off')}
      </span>
    </span>
  );
}

/** The band follows the mouse and what is pressed, and never a finger that only scrolls. */
function markOf({ currentTarget }: MouseEvent<HTMLElement>): void {
  currentTarget.querySelector<HTMLElement>('.menu-mark')?.focus({ preventScroll: true });
}

function StandingOf({ kind, value }: Standing) {
  const { text, number } = useI18n();
  const isLevel = kind === 'level';
  if (value === null) return text(isLevel ? 'start.noLevel' : 'start.noRecord');
  const word = text(isLevel ? 'start.level' : 'start.record');
  return (
    <>
      {/* In one piece, or the browser joins the word and the number in the description of the line. */}
      <span className="sr-only">{`${word} ${number(value)}`}</span>
      <span aria-hidden="true">
        {word}{' '}
        <strong>
          <Digits>{number(value)}</Digits>
        </strong>
      </span>
    </>
  );
}
