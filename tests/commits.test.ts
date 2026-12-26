import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const person = 'A Person <person@example.com>';
let clone = '';

function git(args: string[], input?: string): string {
  return execFileSync('git', args, { cwd: clone, encoding: 'utf8', input, stdio: 'pipe' });
}

function commit(message: string, author = person): string {
  const [name = '', email = ''] = author.replace('>', '').split(' <');
  git(['config', 'user.name', name]);
  git(['config', 'user.email', email]);
  return git(['commit', '--allow-empty', '-F', '-'], message);
}

beforeAll(() => {
  clone = mkdtempSync(join(tmpdir(), 'carry-one-commits-'));
  for (const part of ['.githooks', 'scripts']) cpSync(part, join(clone, part), { recursive: true });
  git(['init', '--quiet']);
  execFileSync(process.execPath, ['scripts/commits.mjs', 'setup'], { cwd: clone });
});

afterAll(() => rmSync(clone, { recursive: true, force: true }));

describe('commits carry no tool credits', () => {
  it.each([
    ['a co-author', 'CO-001: x\n\nCo-Authored-By: Claude <noreply@anthropic.com>'],
    ['a co-author in lower case', 'CO-001: x\n\nco-authored-by: Someone <a@b.c>'],
    ['a session link', 'CO-001: x\n\nClaude-Session: https://claude.ai/code/session_0'],
    ['a tool footer', 'CO-001: x\n\n🤖 Generated with [Claude Code](https://claude.com/claude-code)'],
    ['a co-author with Windows line endings', 'CO-001: x\r\n\r\nCo-Authored-By: Claude <noreply@anthropic.com>\r\n'],
  ])('refuses %s', (_name, message) => {
    expect(() => commit(message)).toThrow(/credit line/);
  });

  it('refuses a tool as the author', () => {
    expect(() => commit('CO-001: x', 'Claude <noreply@anthropic.com>')).toThrow(/a tool is the author/);
  });

  it('accepts a plain commit and prose that names a trailer', () => {
    commit('CO-001: x');
    commit('CO-001: x\n\nRefuses a `Co-Authored-By:` line.');
  });

  // Written by hand, so the test needs no key: only the header matters.
  it.each([
    ['refuses a commit signed with an SSH key', 'SSH', 'CO-001: x', 1],
    ['accepts a merge signed by GitHub', 'PGP', 'CO-001: x', 0],
    ['accepts a message that quotes a signature', '', 'CO-001: x\n\n-----BEGIN SSH SIGNATURE-----', 0],
  ])('%s', (_name, type, message, status) => {
    commit('CO-001: base');
    const base = git(['rev-parse', 'HEAD']).trim();
    const who = `${person} 1700000000 +0000`;
    const signature = type && `gpgsig -----BEGIN ${type} SIGNATURE-----\n abc\n -----END ${type} SIGNATURE-----\n`;
    const tree = git(['rev-parse', 'HEAD^{tree}']).trim();
    const body = `tree ${tree}\nparent ${base}\nauthor ${who}\ncommitter ${who}\n${signature}\n${message}\n`;
    const id = git(['hash-object', '-t', 'commit', '-w', '--stdin'], body).trim();
    const result = spawnSync(process.execPath, ['scripts/commits.mjs', 'check', `${base}..${id}`], { cwd: clone, encoding: 'utf8' });
    expect(result.status).toBe(status);
    if (status === 1) expect(result.stderr).toContain('signed with an SSH key');
  });

  it('cleans the last commit', () => {
    git(['-c', 'core.hooksPath=/dev/null', 'commit', '--allow-empty', '-F', '-'], 'CO-001: y\n\nWhy.\n\nCo-Authored-By: Claude <noreply@anthropic.com>');
    execFileSync(process.execPath, ['scripts/commits.mjs', 'clean'], { cwd: clone, stdio: 'pipe' });
    expect(git(['log', '-1', '--format=%B']).trim()).toBe('CO-001: y\n\nWhy.');
  });

  // A cloud session commits as the tool and signs with the tool's key, unless told otherwise.
  it.each([
    ['in a cloud session, sets the maintainer and stops signing', 'true', ['Rafael Silva Lor', '141507006+rafaelsilvalor@users.noreply.github.com', 'false']],
    ['on a computer, keeps the identity of whoever cloned it', '', ['', '', '']],
  ])('%s', (_name, remote, expected) => {
    const keys = ['user.name', 'user.email', 'commit.gpgsign'];
    for (const key of keys) git(['config', '--local', key, 'before']);
    for (const key of keys) git(['config', '--local', '--unset', key]);
    execFileSync(process.execPath, ['scripts/commits.mjs', 'setup'], { cwd: clone, env: { ...process.env, CLAUDE_CODE_REMOTE: remote } });
    expect(keys.map((key) => git(['config', '--local', '--default', '', '--get', key]).trim())).toEqual(expected);
  });

  it('runs the setup when a session starts', () => {
    const settings = readFileSync('.claude/settings.json', 'utf8');
    expect(JSON.parse(settings)).toHaveProperty('hooks.SessionStart.0.hooks.0.command', 'node "$CLAUDE_PROJECT_DIR/scripts/commits.mjs" setup');
  });

  it('asks Claude Code not to write them', () => {
    const settings = JSON.parse(readFileSync('.claude/settings.json', 'utf8')) as { attribution?: unknown };
    expect(settings.attribution).toEqual({ commit: '', pr: '', sessionUrl: false });
  });
});
