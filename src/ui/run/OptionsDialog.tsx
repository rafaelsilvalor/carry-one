import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ClockNotice } from './ClockNotice';
import { PadHints } from '../navigation/PadHints';
import { settingsOf, type Place, type SettingId } from '../start/menu';
import { menuLook, MenuPanel, MenuWater } from '../start/MenuPanel';
import { useMenu } from '../start/useMenu';
import { useSettings } from '../start/useSettings';
import { useTheme } from '../theme/useTheme';

interface Props {
  /** Whether the time of the run goes on under it. */
  isRunning: boolean;
  /** Back to what was under it. */
  onClose(): void;
}

/**
 * The settings of the start, over a run: the same lines, keys and look, so what is new there is also here.
 * It is out of the run on the page, whose styles are for the question.
 */
export function OptionsDialog({ isRunning, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const settings = useSettings();
  const hasWater = useTheme().water !== undefined;
  const [place, setPlace] = useState<Place>([]);
  // Before the menu looks for its mark, because nothing in a closed dialog takes the focus.
  useLayoutEffect(() => {
    const opened = dialog.current;
    opened?.showModal();
    // Closing gives the focus back to the button that opened it.
    return () => opened?.close();
  }, []);
  const available = new Set((Object.keys(settings) as SettingId[]).filter((id) => settings[id] !== undefined));
  const menu = useMenu({ root: settingsOf(available), place, onPlace: setPlace, page: dialog, settings, onExit: onClose });

  return createPortal(
    <dialog
      ref={dialog}
      className="run-options"
      aria-labelledby={menu.titleId}
      onKeyDown={(event) => {
        menu.onKeyDown(event);
        if (event.key !== 'Escape') return;
        // The browser would close it from any level.
        event.preventDefault();
        if (!event.repeat) menu.goBack?.();
      }}
      // The way back of a phone.
      onCancel={(event) => {
        event.preventDefault();
        menu.goBack?.();
      }}
      // Some browsers close it anyway the second time. The news comes late, and it can be open again.
      onClose={({ currentTarget }) => {
        if (!currentTarget.open) onClose();
      }}
    >
      <PadHints />
      <div className="screen start" {...menuLook(menu)}>
        {hasWater ? <MenuWater spot={menu.spot} language={settings.locale} /> : null}
        <div className="start-main">
          <MenuPanel {...{ menu, settings }} notice={isRunning ? <ClockNotice /> : null} />
        </div>
      </div>
    </dialog>,
    document.body,
  );
}
