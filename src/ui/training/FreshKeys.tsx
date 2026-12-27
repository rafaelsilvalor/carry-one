import type { ReactNode } from 'react';
import { useEarlyPressGuard } from '../useEarlyPressGuard';

/** The keys come where the button to start was, so the second tap of a double one would type a digit. */
export function FreshKeys({ children }: { children: ReactNode }) {
  const ignoreEarlyTap = useEarlyPressGuard(true);
  return <div onPointerDownCapture={ignoreEarlyTap}>{children}</div>;
}
