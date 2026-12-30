import type { Track } from './tracks';

/** One screen gives way to the other. */
const crossSeconds = 1.2;
/** Turning it off, or moving the volume, without a click. */
const quickSeconds = 0.08;

export interface MusicChoice {
  isOn: boolean;
  /** From 0 to 100, as the person sees it. */
  volume: number;
}

export interface MusicPlayer {
  /** Call it on every gesture. The browser only lets the audio start there. */
  unlock(): void;
  /** The track of the screen. The same one goes on. The one before plays until this one has arrived. */
  want(track: Track): void;
  /** Call it on a gesture too, because turning it on opens the audio. */
  choose(choice: MusicChoice): void;
  /** Stops where it is while the page is hidden. */
  setHidden(isHidden: boolean): void;
}

/** What the browser gives to the player. */
export interface MusicSource {
  openContext(): AudioContext;
  /** The bytes of the file. It may fail, and then this screen has no music. */
  load(address: string, signal: AbortSignal): Promise<ArrayBuffer>;
}

export const browserSource: MusicSource = {
  openContext: () => new AudioContext(),
  async load(address, signal) {
    const response = await fetch(address, { signal });
    if (!response.ok) throw new Error(`No music at ${address}: ${response.status}`);
    return response.arrayBuffer();
  },
};

/** Ears hear the double of a small number as much more than the double of a big one. */
export const gainOf = ({ isOn, volume }: MusicChoice): number => (isOn ? (volume / 100) ** 2 : 0);

interface Playing {
  track: Track;
  stop(seconds: number): void;
}

export function createMusicPlayer(choice: MusicChoice, source: MusicSource = browserSource): MusicPlayer {
  let context: AudioContext | undefined;
  let master: GainNode | undefined;
  let wanted: Track | undefined;
  let playing: Playing | undefined;
  let coming: { track: Track; request: AbortController } | undefined;
  /** Asked for again only by another screen or by turning it on, and not by each key. */
  let failed: Track | undefined;
  let isHidden = false;

  const isSilent = () => gainOf(choice) === 0;

  function unlock() {
    if (isSilent() || isHidden) return;
    try {
      context ??= source.openContext();
    } catch {
      return; // No audio here: the game goes on without it.
    }
    if (master === undefined) {
      master = context.createGain();
      master.gain.value = gainOf(choice);
      master.connect(context.destination);
    }
    if (context.state !== 'running') context.resume().catch(() => {});
    follow();
  }

  /** Brings what is heard closer to what is wanted. */
  function follow() {
    if (context === undefined || master === undefined || wanted === undefined || isSilent()) return;
    if (coming?.track === wanted || failed === wanted) return;
    giveUp();
    if (playing?.track !== wanted) void change(context, master, wanted);
  }

  /** What was on its way is for a screen that the person has left. */
  function giveUp() {
    coming?.request.abort();
    coming = undefined;
  }

  async function change(audio: AudioContext, output: AudioNode, track: Track) {
    const mine = { track, request: new AbortController() };
    coming = mine;
    let buffer: AudioBuffer | undefined;
    try {
      buffer = await audio.decodeAudioData(await source.load(track.address, mine.request.signal));
    } catch {
      // Without a network, or with a broken file, this screen is silent.
    }
    if (coming !== mine) return;
    coming = undefined;
    if (buffer === undefined) failed = track;
    playing?.stop(crossSeconds);
    playing = buffer && start(audio, output, track, buffer);
  }

  return {
    unlock,
    want(track) {
      if (track !== wanted) failed = undefined;
      wanted = track;
      follow();
    },
    choose(next) {
      if (!choice.isOn) failed = undefined;
      choice = next;
      if (context && master) master.gain.setTargetAtTime(gainOf(choice), context.currentTime, quickSeconds / 3);
      if (isSilent()) {
        giveUp();
        playing?.stop(quickSeconds);
        playing = undefined;
        // After the fade. A device does not have to keep playing silence.
        setTimeout(() => {
          if (isSilent()) context?.suspend().catch(() => {});
        }, quickSeconds * 2000);
      } else unlock();
    },
    setHidden(next) {
      isHidden = next;
      if (context === undefined || isSilent()) return;
      (isHidden ? context.suspend() : context.resume()).catch(() => {});
    },
  };
}

function start(context: AudioContext, output: AudioNode, track: Track, buffer: AudioBuffer): Playing {
  const envelope = context.createGain();
  const startedAt = context.currentTime;
  envelope.gain.setValueAtTime(0, startedAt);
  envelope.gain.linearRampToValueAtTime(1, startedAt + crossSeconds);
  envelope.connect(output);
  const node = context.createBufferSource();
  node.buffer = buffer;
  node.loop = true;
  node.loopStart = track.loopStart;
  node.loopEnd = track.loopEnd;
  node.connect(envelope);
  node.onended = () => envelope.disconnect();
  node.start();
  return {
    track,
    stop(seconds) {
      const now = context.currentTime;
      // Not every browser says where a fade is, and it may not have ended.
      const heard = Math.min(1, (now - startedAt) / crossSeconds);
      envelope.gain.cancelScheduledValues(now);
      envelope.gain.setValueAtTime(heard, now);
      envelope.gain.linearRampToValueAtTime(0, now + seconds);
      node.stop(now + seconds);
    },
  };
}
