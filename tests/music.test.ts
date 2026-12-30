import { afterEach, describe, expect, it, vi } from 'vitest';
import { readMusic, saveMusic } from '../src/storage/settings';
import { createMusicPlayer, gainOf } from '../src/ui/music/player';
import type { Track } from '../src/ui/music/tracks';

const menu: Track = { address: 'menu', loopStart: 2, loopEnd: 10 };
const climb: Track = { address: 'climb', loopStart: 3, loopEnd: 12 };
const on = { isOn: true, volume: 50 };

/** Only what the player touches. */
function fakeAudio() {
  const nodes: { address: string; loop: boolean; loopStart: number; loopEnd: number; start: () => void; stop: ReturnType<typeof vi.fn> }[] = [];
  const param = () => ({ value: 0, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), cancelScheduledValues: vi.fn(), setTargetAtTime: vi.fn() });
  const gains: ReturnType<typeof param>[] = [];
  const context = {
    state: 'running',
    currentTime: 0,
    destination: {},
    resume: vi.fn(() => Promise.resolve()),
    suspend: vi.fn(() => Promise.resolve()),
    decodeAudioData: (bytes: { address: string }) => Promise.resolve(bytes),
    createGain: () => {
      gains.push(param());
      return { gain: gains.at(-1), connect: vi.fn(), disconnect: vi.fn() };
    },
    createBufferSource: () => {
      const node = { address: '', loop: false, loopStart: 0, loopEnd: 0, connect: vi.fn(), start: () => void nodes.push(node), stop: vi.fn() };
      return Object.defineProperty(node, 'buffer', { set: ({ address }: { address: string }) => (node.address = address) });
    },
  };
  const openContext = vi.fn(() => context as unknown as AudioContext);
  const load = vi.fn<(address: string, signal: AbortSignal) => Promise<ArrayBuffer>>((address) => Promise.resolve({ address } as unknown as ArrayBuffer));
  return { context, nodes, gains, source: { openContext, load } };
}

const settle = () => new Promise((done) => setTimeout(done));

describe('the music player', () => {
  it('neither opens the audio nor downloads before a gesture', async () => {
    const { nodes, source } = fakeAudio();
    const player = createMusicPlayer(on, source);
    player.want(menu);
    await settle();
    expect(source.openContext).not.toHaveBeenCalled();
    expect(source.load).not.toHaveBeenCalled();
    player.unlock();
    player.unlock();
    await settle();
    expect(source.openContext).toHaveBeenCalledOnce();
    expect(source.load.mock.calls.map(([address]) => address)).toEqual(['menu']);
    expect(nodes).toMatchObject([{ address: 'menu', loop: true, loopStart: 2, loopEnd: 10 }]);
  });

  it('goes on with the same track, and changes with a fade when the other has arrived', async () => {
    const { nodes, source } = fakeAudio();
    const player = createMusicPlayer(on, source);
    player.want(menu);
    player.unlock();
    await settle();
    player.want(menu);
    await settle();
    expect(nodes).toHaveLength(1);
    player.want(climb);
    expect(nodes[0]?.stop).not.toHaveBeenCalled();
    await settle();
    expect(nodes.map(({ address }) => address)).toEqual(['menu', 'climb']);
    expect(nodes[0]?.stop).toHaveBeenCalledWith(1.2);
  });

  it('never starts a track that comes after the person has left its screen', async () => {
    const { nodes, source } = fakeAudio();
    const player = createMusicPlayer(on, source);
    player.want(menu);
    player.unlock();
    await settle();
    player.want(climb);
    player.want(menu);
    await settle();
    expect(nodes.map(({ address }) => address)).toEqual(['menu']);
    expect(nodes[0]?.stop).not.toHaveBeenCalled();
  });

  it('asks again for a track that was left halfway, and only hears the last request', async () => {
    const { nodes, source } = fakeAudio();
    const waiting: { address: string; signal: AbortSignal; come: () => void }[] = [];
    source.load.mockImplementation(
      (address: string, signal: AbortSignal) =>
        new Promise((come) => waiting.push({ address, signal, come: () => come({ address } as unknown as ArrayBuffer) })),
    );
    const player = createMusicPlayer(on, source);
    player.want(menu);
    player.unlock();
    player.want(climb);
    player.want(menu);
    expect(waiting.map(({ address, signal }) => [address, signal.aborted])).toEqual([
      ['menu', true],
      ['climb', true],
      ['menu', false],
    ]);
    for (const { come } of waiting) {
      come();
      await settle();
    }
    expect(nodes.map(({ address }) => address)).toEqual(['menu']);
    expect(nodes[0]?.stop).not.toHaveBeenCalled();
  });

  it('leaves in the middle of the first fade from where it is', async () => {
    const { context, gains, source } = fakeAudio();
    const player = createMusicPlayer(on, source);
    player.want(menu);
    player.unlock();
    await settle();
    context.currentTime = 0.3;
    player.want(climb);
    await settle();
    expect(gains[1]?.setValueAtTime.mock.lastCall).toEqual([0.25, 0.3]);
  });

  it('lets the audio of the device rest while it is off', async () => {
    const { context, source } = fakeAudio();
    const player = createMusicPlayer(on, source);
    player.want(menu);
    player.unlock();
    player.choose({ ...on, isOn: false });
    await vi.waitFor(() => expect(context.suspend).toHaveBeenCalledOnce());
    player.setHidden(true);
    player.setHidden(false);
    expect(context.resume).not.toHaveBeenCalled();
  });

  it('downloads nothing while it is off, stops at once, and comes back', async () => {
    const { nodes, source } = fakeAudio();
    const player = createMusicPlayer({ ...on, isOn: false }, source);
    player.want(menu);
    player.unlock();
    await settle();
    expect(source.load).not.toHaveBeenCalled();
    player.choose(on);
    await settle();
    expect(nodes).toHaveLength(1);
    player.choose({ ...on, isOn: false });
    expect(nodes[0]?.stop).toHaveBeenCalledWith(0.08);
    player.want(climb);
    player.unlock();
    await settle();
    expect(source.load).toHaveBeenCalledOnce();
  });

  it('is silent when a file does not come, asks once, and plays the next screen', async () => {
    const { nodes, source } = fakeAudio();
    const player = createMusicPlayer(on, source);
    player.want(menu);
    player.unlock();
    await settle();
    source.load.mockRejectedValueOnce(new Error('offline'));
    player.want(climb);
    await settle();
    expect(nodes[0]?.stop).toHaveBeenCalled();
    player.unlock();
    player.unlock();
    await settle();
    expect(source.load).toHaveBeenCalledTimes(2);
    player.want(menu);
    await settle();
    expect(nodes.map(({ address }) => address)).toEqual(['menu', 'menu']);
  });

  it('goes on without a browser that has audio', () => {
    const { source } = fakeAudio();
    source.openContext.mockImplementation(() => {
      throw new Error('none');
    });
    const player = createMusicPlayer(on, source);
    player.want(menu);
    expect(() => player.unlock()).not.toThrow();
    expect(() => player.setHidden(true)).not.toThrow();
  });

  it('stops while the page is hidden', () => {
    const { context, source } = fakeAudio();
    const player = createMusicPlayer(on, source);
    player.want(menu);
    player.unlock();
    player.setHidden(true);
    expect(context.suspend).toHaveBeenCalledOnce();
    player.setHidden(false);
    expect(context.resume).toHaveBeenCalledOnce();
  });

  it('moves the volume, and is silent at the end of it', () => {
    const { gains, source } = fakeAudio();
    const player = createMusicPlayer(on, source);
    player.want(menu);
    player.unlock();
    expect(gains[0]?.value).toBe(0.25);
    player.choose({ isOn: true, volume: 100 });
    expect(gains[0]?.setTargetAtTime).toHaveBeenCalledWith(1, 0, expect.any(Number));
    expect(gainOf({ isOn: false, volume: 100 })).toBe(0);
  });
});

describe('the saved music', () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    [null, { isOn: true, volume: 60 }],
    ['off 25', { isOn: false, volume: 25 }],
    ['on 100', { isOn: true, volume: 100 }],
    ['on 999', { isOn: true, volume: 100 }],
    ['on 0', { isOn: true, volume: 5 }],
    ['loud', { isOn: true, volume: 60 }],
  ])('reads %s', (saved, expected) => {
    vi.stubGlobal('localStorage', { getItem: () => saved });
    expect(readMusic()).toEqual(expected);
  });

  it('is read back', () => {
    const items = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (key: string) => items.get(key) ?? null, setItem: (key: string, value: string) => void items.set(key, value) });
    saveMusic({ isOn: false, volume: 35 });
    expect(readMusic()).toEqual({ isOn: false, volume: 35 });
  });
});
