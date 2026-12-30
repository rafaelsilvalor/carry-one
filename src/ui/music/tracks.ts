import climb from './climb.mp3';
import menu from './menu.mp3';
import result from './result.mp3';
import sprint from './sprint.mp3';
import training from './training.mp3';

/** What each screen plays. The Evolution gets its own with its screen. */
export type TrackName = 'menu' | 'climb' | 'sprint' | 'training' | 'result';

export interface Track {
  address: string;
  /**
   * In seconds. It plays from the start of the file up to `loopEnd`, and goes on from `loopStart` for ever.
   * The file has half a second more after `loopEnd`, equal to what follows `loopStart`: a browser that adds
   * silence before an MP3 moves both points together, and nobody hears it.
   */
  loopStart: number;
  loopEnd: number;
}

/** Only the addresses: the file comes when its screen plays. How each one was cut: docs/adr/0028. */
export const tracks: Record<TrackName, Track> = {
  menu: { address: menu, loopStart: 62.7, loopEnd: 131.27143 },
  climb: { address: climb, loopStart: 19.44, loopEnd: 151.44052 },
  // The whole music, longer than a run: it only comes back to the start in who leaves the end waiting.
  sprint: { address: sprint, loopStart: 0.1, loopEnd: 132.9 },
  training: { address: training, loopStart: 19.6, loopEnd: 120.65263 },
  result: { address: result, loopStart: 9.23, loopEnd: 73.84692 },
};
