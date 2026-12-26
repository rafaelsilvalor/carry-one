import { afterEach, describe, expect, it, vi } from 'vitest';
import { readSoundOn, saveSoundOn } from '../src/storage/settings';
import { createSoundPlayer } from '../src/ui/sound/player';
import { scheduleNotes } from '../src/ui/sound/schedule';
import type { Note } from '../src/ui/theme/format';

const low: Note = { wave: 'sine', frequency: 200, durationMs: 100, gain: 0.2 };
const high: Note = { wave: 'square', frequency: 800, durationMs: 20, gain: 0.1 };

describe('scheduling a sound', () => {
  it('plays each note right after the one before it', () => {
    const notes = scheduleNotes([low, high], 3);
    expect(notes).toMatchObject([
      { wave: 'sine', frequency: 200 },
      { wave: 'square', frequency: 800 },
    ]);
    expect(notes[0]?.start).toBe(3);
    expect(notes[0]?.end).toBeCloseTo(3.1);
    expect(notes[1]?.start).toBeCloseTo(3.1);
    expect(notes[1]?.end).toBeCloseTo(3.12);
  });

  it.each([low, high])('fades each note in and out, even the shortest: $durationMs ms', (note) => {
    const [scheduled] = scheduleNotes([note], 0);
    const curve = scheduled?.curve ?? [];
    expect(curve.map(({ gain }) => gain)).toEqual([0, note.gain, note.gain, 0]);
    expect(curve[0]?.at).toBe(0);
    expect(curve[3]?.at).toBe(scheduled?.end);
    const gaps = curve.slice(1).map(({ at }, i) => at - (curve[i]?.at ?? NaN));
    // Shorter than 3 ms is heard as a click.
    for (const gap of gaps) expect(gap).toBeGreaterThan(0.003);
  });

  it('is empty for a silent sound', () => {
    expect(scheduleNotes([], 0)).toEqual([]);
  });
});

/** Only what the player touches. Like the browser's, it wakes up some time after `resume`. */
function fakeAudio(state: AudioContextState = 'running') {
  const started: { frequency: number; stops: number[] }[] = [];
  const param = () => ({ value: 0, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() });
  const context = {
    state,
    currentTime: 0,
    destination: {},
    resume: vi.fn(() => Promise.resolve()),
    createGain: () => ({ gain: param(), connect: vi.fn() }),
    createOscillator: () => {
      const note = { frequency: 0, stops: [] as number[] };
      return {
        type: 'sine',
        frequency: {
          set value(hertz: number) {
            note.frequency = hertz;
          },
        },
        connect: vi.fn(),
        start: () => void started.push(note),
        stop: (at: number) => void note.stops.push(at),
      };
    },
  };
  const open = vi.fn(() => context as unknown as AudioContext);
  return { context, started, open, heard: () => started.map(({ frequency }) => frequency) };
}

describe('the sound player', () => {
  it('opens the audio only on a gesture, and once', () => {
    const { open, heard } = fakeAudio();
    const player = createSoundPlayer(true, open);
    player.play([low]);
    expect(open).not.toHaveBeenCalled();
    player.unlock();
    player.unlock();
    player.play([low, high]);
    expect(open).toHaveBeenCalledTimes(1);
    expect(heard()).toEqual([200, 800]);
  });

  it('drops a sound that could not start in time, and wakes the audio on the next gesture', () => {
    const { context, open, heard } = fakeAudio('suspended');
    const player = createSoundPlayer(true, open);
    player.unlock();
    player.play([low]);
    expect(context.resume).toHaveBeenCalled();
    context.state = 'running';
    expect(heard()).toEqual([]);
    player.play([high]);
    expect(heard()).toEqual([800]);
  });

  it('cuts the sound still playing when another starts', () => {
    const { context, open, started } = fakeAudio();
    const player = createSoundPlayer(true, open);
    player.unlock();
    player.play([low]);
    context.currentTime = 0.05;
    player.play([high]);
    expect(started[0]?.stops.at(-1)).toBeLessThan(0.07);
  });

  it('is silent when off, stops at once when turned off, and is ready when turned on', () => {
    const { open, heard, started } = fakeAudio();
    const player = createSoundPlayer(false, open);
    player.unlock();
    player.play([low]);
    expect(open).not.toHaveBeenCalled();
    player.setOn(true);
    player.play([low]);
    player.setOn(false);
    expect(started[0]?.stops.at(-1)).toBeLessThan(0.02);
    player.play([high]);
    expect(heard()).toEqual([200]);
  });

  it('never throws when the audio is missing or refused', async () => {
    const missing = createSoundPlayer(true, () => {
      throw new ReferenceError('AudioContext is not defined');
    });
    const { context, open } = fakeAudio('suspended');
    context.resume.mockRejectedValue(new DOMException('Refused', 'NotAllowedError'));
    for (const player of [missing, createSoundPlayer(true, open)]) {
      player.unlock();
      player.play([low]);
      player.setOn(false);
    }
    // An unhandled rejection would fail the test run.
    await new Promise((resolve) => setTimeout(resolve));
  });
});

describe('the saved choice of sound', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is on until someone turns it off, and is read back', () => {
    const items = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
    });
    expect(readSoundOn()).toBe(true);
    saveSoundOn(false);
    expect(readSoundOn()).toBe(false);
    expect([...items.keys()]).toEqual(['carry-one.sound']);
    saveSoundOn(true);
    expect(readSoundOn()).toBe(true);
  });

  it('is on when the storage is blocked', () => {
    const refuse = () => {
      throw new DOMException('The operation is insecure.', 'SecurityError');
    };
    vi.stubGlobal('localStorage', { getItem: refuse, setItem: refuse });
    expect(() => saveSoundOn(false)).not.toThrow();
    expect(readSoundOn()).toBe(true);
  });
});
