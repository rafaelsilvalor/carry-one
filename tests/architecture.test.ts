import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const eslint = new ESLint();

async function rulesBrokenBy(filePath: string, code: string): Promise<(string | null)[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return result?.messages.map((message) => message.ruleId) ?? [];
}

describe('src/core/ stays independent', () => {
  it.each([
    ['React', "import { useState } from 'react';\nexport const x = useState;\n", 'no-restricted-imports'],
    ['the screen layer', "import { App } from '../../ui/App';\nexport const x = App;\n", 'no-restricted-imports'],
    ['storage', "import { db } from '../../storage/db';\nexport const x = db;\n", 'no-restricted-imports'],
    ['Zod outside scenario', "import { z } from 'zod';\nexport const x = z;\n", 'no-restricted-imports'],
    ['the DOM', 'export const x = document;\n', 'no-restricted-globals'],
    ['the clock', 'export const x = Date.now();\n', 'no-restricted-globals'],
    ['Math.random', 'export const x = Math.random();\n', 'no-restricted-properties'],
  ])('rejects %s', async (_name, code, rule) => {
    expect(await rulesBrokenBy('src/core/engine/example.ts', code)).toContain(rule);
  });

  it('accepts Zod in src/core/scenario/', async () => {
    const code = "import { z } from 'zod';\nexport const x = z;\n";
    expect(await rulesBrokenBy('src/core/scenario/example.ts', code)).toEqual([]);
  });

  it('accepts React in src/ui/', async () => {
    const code = "import { useState } from 'react';\nexport const x = useState;\n";
    expect(await rulesBrokenBy('src/ui/example.ts', code)).toEqual([]);
  });

  it('rejects any', async () => {
    expect(await rulesBrokenBy('src/ui/example.ts', 'export const x: any = 1;\n')).toContain(
      '@typescript-eslint/no-explicit-any',
    );
  });
});
