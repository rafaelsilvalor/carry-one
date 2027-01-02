import type { RefObject } from 'react';
import type { MessageKey } from '../i18n/translator';
import { useI18n } from '../i18n/useI18n';
import { PadHints } from '../navigation/PadHints';
import { ClockNotice } from './ClockNotice';

export interface LeaveTexts {
  /** What leaving loses, and why the time goes on or not. */
  warning: MessageKey;
  stay: MessageKey;
  /** Also the name of the button that opens the dialog. */
  leave: MessageKey;
}

interface Props {
  texts: LeaveTexts;
  /** Whether the time of the run goes on under it. */
  isRunning: boolean;
  ref: RefObject<HTMLDialogElement | null>;
  onOptions(): void;
  onLeave(): void;
  onClose(): void;
}

/** The menu over a run: on with it, the settings, or out. Staying comes first, so Esc and then Enter does not leave. */
export function LeaveDialog({ ref, texts, isRunning, onOptions, onLeave, onClose }: Props) {
  const { text } = useI18n();
  return (
    <dialog
      ref={ref}
      className="run-leaving"
      aria-labelledby="run-leaving-title"
      aria-describedby="run-leaving-warning"
      // The browser gives the focus back to the button that opened it, and the next Enter would press it.
      onClose={({ currentTarget }) => {
        // The news comes late, and who is fast has already opened it again.
        if (currentTarget.open) return;
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
        onClose();
      }}
    >
      <h2 id="run-leaving-title">{isRunning ? <ClockNotice /> : text('pause.stopped')}</h2>
      <p id="run-leaving-warning">{text(texts.warning)}</p>
      <div>
        <button type="button" onClick={() => ref.current?.close()}>
          {text(texts.stay)}
        </button>
        <button
          type="button"
          onClick={({ currentTarget }) => {
            // A click does not give it here, and the settings give the focus back to what had it.
            currentTarget.focus();
            onOptions();
          }}
        >
          {text('menu.settings')}
        </button>
        <button type="button" onClick={onLeave}>
          {text(texts.leave)}
        </button>
      </div>
      <PadHints />
    </dialog>
  );
}
