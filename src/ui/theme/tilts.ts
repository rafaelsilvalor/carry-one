import type { Theme } from './format';

/**
 * How the bands of a theme lean. The runs keep this name, so what one of them means never changes:
 * another angle is another name.
 */
export const tilts = ['deg4', 'deg10', 'frame', 'straight'] as const;

export type Tilt = (typeof tilts)[number];

/** Smaller than this, a phone, the bands do not fit and no theme draws them. */
export const roomForBands = '(min-width: 800px) and (min-height: 600px)';

/** The wanted one, or the first that the theme has. Undefined in a theme without a shape. */
export function chooseTilt({ shape }: Theme, wanted: string | null): Tilt | undefined {
  return shape?.tilts.find((tilt) => tilt === wanted) ?? shape?.tilts[0];
}
