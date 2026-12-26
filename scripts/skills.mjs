// Keeps .claude/skills identical to .agents/skills and third-party skills at the version that was read.
//   node scripts/skills.mjs check   fails if anything differs
//   node scripts/skills.mjs sync    copies .agents/skills over .claude/skills
//   node scripts/skills.mjs hash    prints the hash of every third-party skill, to update skills-lock.json
import { createHash } from 'node:crypto';
import { cpSync, existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const source = join(root, '.agents', 'skills');
const copy = join(root, '.claude', 'skills');
const lock = JSON.parse(readFileSync(join(root, 'skills-lock.json'), 'utf8'));

function filesIn(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(dir, join(entry.parentPath, entry.name)).split(sep).join('/'))
    .sort();
}

function hashOf(dir) {
  const hash = createHash('sha256');
  for (const file of filesIn(dir)) {
    const text = readFileSync(join(dir, file), 'utf8').replaceAll('\r\n', '\n');
    hash.update(`${file}\n${text}\n`);
  }
  return hash.digest('hex');
}

const names = (dir) => (existsSync(dir) ? readdirSync(dir).sort() : []);
const command = process.argv[2] ?? 'check';

if (command === 'sync') {
  rmSync(copy, { recursive: true, force: true });
  cpSync(source, copy, { recursive: true });
  console.log(`Copied ${names(copy).length} skills to .claude/skills`);
} else if (command === 'hash') {
  for (const name of Object.keys(lock.skills)) console.log(name, hashOf(join(source, name)));
} else {
  const problems = [];
  for (const name of new Set([...names(source), ...names(copy)])) {
    const [a, b] = [join(source, name), join(copy, name)];
    if (!existsSync(a)) problems.push(`${name}: only in .claude/skills`);
    else if (!existsSync(b)) problems.push(`${name}: missing in .claude/skills, run npm run skills:sync`);
    else if (hashOf(a) !== hashOf(b)) problems.push(`${name}: the two copies differ, run npm run skills:sync`);
  }
  for (const [name, { sha256 }] of Object.entries(lock.skills)) {
    if (!existsSync(join(source, name))) problems.push(`${name}: in skills-lock.json but not installed`);
    else if (hashOf(join(source, name)) !== sha256) problems.push(`${name}: differs from the version that was read`);
  }
  for (const name of names(source)) {
    if (!lock.skills[name] && !lock.own.includes(name)) problems.push(`${name}: not in skills-lock.json`);
  }
  if (problems.length > 0) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  console.log(`${names(source).length} skills checked`);
}
