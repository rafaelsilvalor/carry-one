import type { Note } from '../theme/format';

/** Without them, a note that starts or ends in the middle of its wave clicks. The shortest note has 20 ms. */
const fadeInMs = 5;
const fadeOutMs = 10;

/** Every time is in seconds, on the clock of the AudioContext. */
export interface ScheduledNote extends Pick<Note, 'wave' | 'frequency'> {
  start: number;
  end: number;
  /** The gain goes in a straight line from each point to the next. */
  curve: { at: number; gain: number }[];
}

/** One note after the other, without a gap. */
export function scheduleNotes(notes: readonly Note[], startAt: number): ScheduledNote[] {
  let end = startAt;
  return notes.map(({ wave, frequency, durationMs, gain }) => {
    const start = end;
    end = start + durationMs / 1000;
    return {
      wave,
      frequency,
      start,
      end,
      curve: [
        { at: start, gain: 0 },
        { at: start + fadeInMs / 1000, gain },
        { at: end - fadeOutMs / 1000, gain },
        { at: end, gain: 0 },
      ],
    };
  });
}
