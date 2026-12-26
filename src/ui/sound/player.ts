import type { Note } from '../theme/format';
import { scheduleNotes } from './schedule';

/** The browser takes its next block of audio in a few milliseconds: a fade that starts now would lose its start. */
const leadSeconds = 0.01;
const cutSeconds = 0.005;

export interface SoundPlayer {
  /** Call it on every gesture. The browser only lets the audio start there, and a phone call or another app stops it. */
  unlock(): void;
  /** Replaces the sound still playing. With the audio not running, the sound is dropped: late is worse than silent. */
  play(notes: readonly Note[]): void;
  /** Call it on a gesture too, because turning it on opens the audio. */
  setOn(isOn: boolean): void;
}

export function createSoundPlayer(isOn: boolean, openContext = () => new AudioContext()): SoundPlayer {
  let context: AudioContext | undefined;
  let stopLast = () => {};

  function unlock() {
    if (!isOn) return;
    try {
      context ??= openContext();
    } catch {
      return; // No audio here: the game goes on without it.
    }
    if (context.state !== 'running') context.resume().catch(() => {});
  }

  return {
    unlock,
    play(notes) {
      if (!isOn || context?.state !== 'running') return;
      stopLast();
      stopLast = start(context, notes);
    },
    setOn(next) {
      isOn = next;
      if (isOn) unlock();
      else stopLast();
    },
  };
}

/** Gives back how to cut it, with a fade. */
function start(context: AudioContext, notes: readonly Note[]): () => void {
  const output = context.createGain();
  output.connect(context.destination);
  const oscillators = scheduleNotes(notes, context.currentTime + leadSeconds).map((note) => {
    const envelope = context.createGain();
    envelope.gain.value = 0;
    envelope.connect(output);
    note.curve.forEach(({ at, gain }, i) => {
      if (i === 0) envelope.gain.setValueAtTime(gain, at);
      else envelope.gain.linearRampToValueAtTime(gain, at);
    });
    const oscillator = context.createOscillator();
    oscillator.type = note.wave;
    oscillator.frequency.value = note.frequency;
    oscillator.connect(envelope);
    oscillator.start(note.start);
    oscillator.stop(note.end);
    return oscillator;
  });
  return () => {
    const now = context.currentTime;
    output.gain.setValueAtTime(1, now);
    output.gain.linearRampToValueAtTime(0, now + cutSeconds);
    for (const oscillator of oscillators) oscillator.stop(now + cutSeconds);
  };
}
