import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { credits } from '../src/ui/credits/credits';

const notices = readFileSync('THIRD_PARTY_NOTICES.md', 'utf8').split('\n');
const lineOf = (address: string) => notices.find((line) => line.includes(`(${address})`)) ?? '';

describe('the credits', () => {
  it.each(credits)('say of $work what the notices of the repository say', ({ address, license }) => {
    expect(lineOf(address)).toContain(license.name.replace('SIL ', ''));
  });

  it.each(credits.filter(({ kind }) => kind === 'credit.music'))('name the work, everyone in it and the change of $work', ({ work, address, author, guests = '', change, excerpt }) => {
    for (const name of [work, author, ...guests.split(', ')]) expect(lineOf(address)).toContain(name);
    expect(lineOf(address)).toContain(`${excerpt} seconds`);
    expect(change === 'credit.changeInstrumental').toBe(lineOf(address).includes('without the voice'));
  });

  it('have every music file of the game, and none that forbids commercial use', () => {
    const files = readdirSync('src/ui/music').filter((name) => name.endsWith('.mp3'));
    for (const file of files) expect(notices.some((line) => line.includes(`src/ui/music/${file}`) && line.includes('CC BY '))).toBe(true);
    expect(credits.filter(({ kind }) => kind === 'credit.music')).toHaveLength(files.length);
    expect(credits.filter(({ license }) => /NC/.test(license.name))).toEqual([]);
  });
});
