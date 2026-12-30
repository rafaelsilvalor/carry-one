import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import addSub from '../scenarios/climb-add-sub.json';
import allAreas from '../scenarios/climb-all-areas.json';
import training from '../scenarios/training.json';
import { readChoiceId, saveChoiceId } from '../src/storage/settings';
import { App } from '../src/ui/App';
import { I18nProvider } from '../src/ui/i18n/I18nProvider';
import { MusicProvider } from '../src/ui/music/MusicProvider';
import { SoundProvider } from '../src/ui/sound/SoundProvider';
import { ThemeProvider } from '../src/ui/theme/ThemeProvider';
import { scenarioFiles } from '../src/ui/scenarioFiles';
import { chooseScenario, loadClimbs } from '../src/ui/start/climbs';

const idsOf = (files: readonly unknown[]) => loadClimbs(files).climbs.map(({ id }) => id);

describe('the climbs of the start', () => {
  it('come from the files of the game, without any refused', () => {
    const { climbs, errors } = loadClimbs(scenarioFiles);
    expect(errors).toEqual([]);
    expect(climbs.map(({ id }) => id)).toEqual(expect.arrayContaining([addSub.id, allAreas.id]));
    expect(new Set(climbs.map(({ run }) => run))).toEqual(new Set(['climb']));
  });

  it('go from the easiest to the hardest, whatever the order of the files', () => {
    expect(idsOf([allAreas, addSub])).toEqual([addSub.id, allAreas.id]);
  });

  it('leave out another kind of run', () => {
    const { climbs, errors } = loadClimbs([training, allAreas, addSub]);
    expect(errors).toEqual([]);
    expect(climbs.map(({ id }) => id)).toEqual([addSub.id, allAreas.id]);
  });

  it.each([
    ['with an impossible value', { ...addSub, id: 'broken', levelUp: { hits: 0 } }, 'broken'],
    ['without its parent', { ...allAreas, id: 'orphan', extends: 'nobody@1' }, 'orphan'],
    ['without an id', { ...addSub, id: undefined }, ''],
    ['that is not even an object', 'broken', ''],
  ])('stay when there is a file %s', (_problem, file, scenarioId) => {
    const { climbs, errors } = loadClimbs([file, addSub, allAreas]);
    expect(climbs.map(({ id }) => id)).toEqual([addSub.id, allAreas.id]);
    expect(errors).toEqual([expect.objectContaining({ scenarioId })]);
  });
});

describe('the chosen climb', () => {
  const { climbs } = loadClimbs([addSub, allAreas]);

  it.each([
    ['the wanted one', allAreas.id, allAreas.id],
    ['the easiest on the first visit', null, addSub.id],
    ['the easiest when the wanted one no longer exists', 'gone', addSub.id],
  ])('is %s', (_case, wanted, expected) => {
    expect(chooseScenario(climbs, wanted)?.id).toBe(expected);
  });

  it('is none without climbs', () => {
    expect(chooseScenario([], addSub.id)).toBeUndefined();
  });
});

describe('the saved climb', () => {
  afterEach(() => vi.unstubAllGlobals());

  function stubStorage(saved: [string, string][] = []) {
    const items = new Map(saved);
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
    });
  }

  function checkedOnOpening(): string[] {
    const page = renderToStaticMarkup(
      <I18nProvider>
        <ThemeProvider themes={[]}>
          <SoundProvider sounds={undefined}><MusicProvider>
            <App />
          </MusicProvider></SoundProvider>
        </ThemeProvider>
      </I18nProvider>,
    );
    const radios = page.match(/<input type="radio"[^>]*>/g) ?? [];
    return radios.filter((radio) => radio.includes('checked=""')).map((radio) => /value="([^"]*)"/.exec(radio)?.[1] ?? '');
  }

  it('is marked in the first paint of the next visit', () => {
    stubStorage();
    expect(checkedOnOpening()).toEqual([addSub.id]);
    saveChoiceId(allAreas.id);
    expect(readChoiceId()).toBe(allAreas.id);
    expect(checkedOnOpening()).toEqual([allAreas.id]);
  });

  it('gives way to the easiest when it no longer exists', () => {
    stubStorage([['carry-one.climb', 'gone']]);
    expect(checkedOnOpening()).toEqual([addSub.id]);
  });

  it('is ignored when the storage is blocked', () => {
    const refuse = () => {
      throw new DOMException('The operation is insecure.', 'SecurityError');
    };
    vi.stubGlobal('localStorage', { getItem: refuse, setItem: refuse });
    expect(() => saveChoiceId(allAreas.id)).not.toThrow();
    expect(checkedOnOpening()).toEqual([addSub.id]);
  });
});
