import type { PadButton } from './pad';

/** How the buttons of one make of pad look, as the person has them in the hand. */
export interface PadLook {
  names: Readonly<Partial<Record<PadButton, string>>>;
  /** Of the four buttons of the right thumb: what tells them apart before the letter does. */
  colors: Readonly<Record<'a' | 'b' | 'x' | 'y', string>>;
}

const xbox: PadLook = {
  names: { a: 'A', b: 'B', x: 'X', y: 'Y', lb: 'LB', rb: 'RB', lt: 'LT', rt: 'RT', view: 'View' },
  colors: { a: '#7ed957', b: '#ff6b6b', x: '#4cb0ff', y: '#ffc933' },
};

/** Another make is another `PadLook`, chosen here from the `id` of the pad. Every screen asks here. */
export const padLook: PadLook = xbox;
export const colorOf = (button: PadButton): string | undefined => (padLook.colors as Partial<Record<PadButton, string>>)[button];
