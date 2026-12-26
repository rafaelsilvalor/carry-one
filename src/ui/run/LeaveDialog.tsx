import type { RefObject } from 'react';
import { useI18n } from '../i18n/useI18n';

interface Props {
  ref: RefObject<HTMLDialogElement | null>;
  onLeave(): void;
  onClose(): void;
}

/** Staying comes first, so Esc and then Enter does not leave. */
export function LeaveDialog({ ref, onLeave, onClose }: Props) {
  const { text } = useI18n();
  return (
    <dialog
      ref={ref}
      className="run-leaving"
      aria-labelledby="run-leaving-title"
      aria-describedby="run-leaving-warning"
      // The browser gives the focus back to the button that opened it, and the next Enter would press it.
      onClose={() => {
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
        onClose();
      }}
    >
      <h2 id="run-leaving-title">{text('run.leaveQuestion')}</h2>
      <p id="run-leaving-warning">{text('run.leaveWarning')}</p>
      <div>
        <button type="button" onClick={() => ref.current?.close()}>
          {text('run.stay')}
        </button>
        <button type="button" onClick={onLeave}>
          {text('run.leave')}
        </button>
      </div>
    </dialog>
  );
}
