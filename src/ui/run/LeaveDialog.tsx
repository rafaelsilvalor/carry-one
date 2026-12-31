import type { RefObject } from 'react';
import type { MessageKey } from '../i18n/translator';
import { useI18n } from '../i18n/useI18n';
import { PadHints } from '../navigation/PadHints';

export interface LeaveTexts {
  question: MessageKey;
  /** What the person loses, and that the clock goes on. */
  warning: MessageKey;
  stay: MessageKey;
  /** Also the name of the button that opens the dialog. */
  leave: MessageKey;
}

interface Props {
  texts: LeaveTexts;
  ref: RefObject<HTMLDialogElement | null>;
  onLeave(): void;
  onClose(): void;
}

/** Staying comes first, so Esc and then Enter does not leave. */
export function LeaveDialog({ ref, texts, onLeave, onClose }: Props) {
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
      <h2 id="run-leaving-title">{text(texts.question)}</h2>
      <p id="run-leaving-warning">{text(texts.warning)}</p>
      <div>
        <button type="button" onClick={() => ref.current?.close()}>
          {text(texts.stay)}
        </button>
        <button type="button" onClick={onLeave}>
          {text(texts.leave)}
        </button>
      </div>
      <PadHints />
    </dialog>
  );
}
