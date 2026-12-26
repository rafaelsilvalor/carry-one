// Keeps commits free of tool credits: no co-author, session link or tool footer,
// no tool as the author and no tool signature. Settings ask each agent not to write them; this check
// holds when an agent did not read the settings.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const git = (args, input) => execFileSync('git', args, { cwd: root, encoding: 'utf8', input });

// Anchored to line starts, so prose that names a trailer mid-line stays legal.
const creditLines = [
  /^\s*co-authored-by\s*:/i,
  /^\s*claude-session\s*:/i,
  /^[\W_]*generated (with|by) \[?(claude|codex|gemini|antigravity)/i,
];
const maintainer = { name: 'Rafael Silva Lor', email: '141507006+rafaelsilvalor@users.noreply.github.com' };
const toolAuthor = /@(anthropic|openai)\.com>/i;

export function problemsIn(message, authors = '') {
  const problems = message
    .split(/\r?\n/)
    .filter((line) => creditLines.some((pattern) => pattern.test(line)))
    .map((line) => `credit line: ${line.trim()}`);
  if (toolAuthor.test(authors)) problems.push(`a tool is the author: ${authors.trim()}`);
  return problems;
}

export function withoutCredits(message) {
  const kept = message.split(/\r?\n/).filter((line) => !creditLines.some((pattern) => pattern.test(line)));
  return `${kept.join('\n').trim()}\n`;
}

function fail(problems) {
  console.error(problems.join('\n'));
  console.error('Remove the credit lines, or set git user.name and user.email to the maintainer (AGENTS.md, "Mudanças").');
  process.exit(1);
}

const commands = {
  // Turns the hook on in this clone. Runs from "prepare", so it never breaks an install,
  // and when a Claude Code session starts.
  setup() {
    if (!existsSync(join(root, '.git'))) return;
    git(['config', 'core.hooksPath', '.githooks']);
    // A cloud session commits as the tool and signs with the tool's key.
    if (process.env.CLAUDE_CODE_REMOTE !== 'true') return;
    git(['config', 'user.name', maintainer.name]);
    git(['config', 'user.email', maintainer.email]);
    git(['config', 'commit.gpgsign', 'false']);
  },
  hook(file) {
    const authors = `${git(['var', 'GIT_AUTHOR_IDENT'])}${git(['var', 'GIT_COMMITTER_IDENT'])}`;
    const problems = problemsIn(readFileSync(file, 'utf8'), authors);
    if (problems.length > 0) fail(problems);
  },
  check(range) {
    const problems = git(['rev-list', range]).split('\n').filter(Boolean).flatMap((commit) => {
      const [authors, message] = git(['show', '-s', '--format=%an <%ae> / %cn <%ce>%x00%B', commit]).split('\0');
      const problems = problemsIn(message, authors);
      // Cloud sessions sign with a key that is not the maintainer's. Any SSH signature is
      // refused, because that key can change. GitHub signs its own merges with PGP.
      const [headers] = git(['cat-file', 'commit', commit]).split('\n\n');
      if (/^gpgsig\S* -----BEGIN SSH SIGNATURE-----/m.test(headers)) problems.push('signed with an SSH key: run "npm run prepare" and commit again');
      return problems.map((problem) => `${commit.slice(0, 7)} ${problem}`);
    });
    if (problems.length > 0) fail(problems);
    console.log(`No tool credits in ${range}`);
  },
  text() {
    const problems = problemsIn(readFileSync(0, 'utf8'));
    if (problems.length > 0) fail(problems);
  },
  // Cleans the last commit. Only for commits that were never pushed.
  clean() {
    const message = withoutCredits(git(['show', '-s', '--format=%B', 'HEAD']));
    git(['commit', '--amend', '--allow-empty', '--reset-author', '--quiet', '-F', '-'], message);
  },
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [name, value] = process.argv.slice(2);
  if (!Object.hasOwn(commands, name ?? '')) fail([`unknown command: ${name}`]);
  commands[name](value);
}
