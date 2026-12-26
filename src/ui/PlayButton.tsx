import type { ReactNode, RefObject } from 'react';

interface Props {
  ref: RefObject<HTMLButtonElement | null>;
  children: ReactNode;
  onPlay(): void;
}

/** The one action of a screen. It takes the focus, so Enter is enough. */
export function PlayButton({ ref, children, onPlay }: Props) {
  return (
    <button
      ref={ref}
      type="button"
      className="play"
      autoFocus
      // Enter still held from the last answer would start another run.
      onKeyDown={(event) => event.repeat && event.preventDefault()}
      onClick={onPlay}
    >
      {children}
    </button>
  );
}
