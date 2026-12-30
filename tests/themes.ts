import mix from '../themes/mix.json' with { type: 'json' };

/** Light, serif and quiet: as far from Mix as the format goes. It is not in the game. */
export const paper = {
  ...mix,
  id: 'paper',
  name: { en: 'Paper', 'pt-BR': 'Papel' },
  colors: {
    bg: '#ffffff',
    surface: '#eeeeee',
    line: '#767676',
    text: '#111111',
    muted: '#555555',
    ink: '#ffffff',
    hit: '#0b5c2e',
    miss: '#a01818',
    rung: '#0b4a8f',
    streak: '#7a1f7a',
  },
  typography: {
    text: { family: ['Georgia', 'serif'], weight: 400 },
    display: { family: ['Arial', 'sans-serif'], weight: 700 },
  },
  sounds: { ...mix.sounds, hit: [{ wave: 'sine', frequency: 440, durationMs: 60, gain: 0.1 }] },
  effectIntensity: 0,
};

/** Mix with a shape: bands, a stripe and every way to lean them. It is not in the game. */
export const banded = {
  ...mix,
  id: 'banded',
  name: { en: 'Banded', 'pt-BR': 'Faixas' },
  shape: {
    tilts: ['deg4', 'deg10', 'frame', 'straight'],
    bands: {
      question: { fill: '#ffffff', text: '#071a63', end: '#ff2d55' },
      answer: { fill: '#0b37b8', text: '#ffffff', end: '#7fe3ff' },
    },
    stripe: '#0d2b3f',
  },
};
