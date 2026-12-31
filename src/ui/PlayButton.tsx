import { useLayoutEffect, type CSSProperties, type RefObject } from 'react';

interface Props {
  ref: RefObject<HTMLButtonElement | null>;
  children: string;
  /** The ids of what a screen reader says after the name, on a screen that needs reading first. */
  describedBy?: string;
  /** The one action is to go back, so Escape and B do it too. */
  isBack?: boolean;
  onPlay(): void;
}

/** The one action of a screen. It takes the focus, so Enter is enough. */
export function PlayButton({ ref, children, describedBy, isBack = false, onPlay }: Props) {
  // Not `autoFocus`, which scrolls a small screen past its title.
  useLayoutEffect(() => ref.current?.focus({ preventScroll: true }), [ref]);
  return (
    <button
      ref={ref}
      type="button"
      className="play"
      data-back={isBack || undefined}
      aria-describedby={describedBy}
      style={{ '--length': children.length } as CSSProperties}
      // Enter still held from the last answer would start another run.
      onKeyDown={(event) => event.repeat && event.preventDefault()}
      onClick={onPlay}
    >
      {children}
    </button>
  );
}
