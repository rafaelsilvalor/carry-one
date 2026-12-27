import ts from 'typescript';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { describePrompt, type Question } from '../src/core/engine/question';
import type { Attempt, ErrorType } from '../src/core/telemetry/attempt';

const contracts = 'src/core/engine/question.ts';
const checker = 'src/core/validators/checkAnswer.ts';

/** Type errors in the core after rewriting the contracts file in memory. */
function typeErrors(rewrite: (source: string) => string): string[] {
  const config: unknown = ts.readConfigFile('tsconfig.json', ts.sys.readFile).config;
  const { options } = ts.parseJsonConfigFileContent(config, ts.sys, '.');
  const host = ts.createCompilerHost(options);
  const readFile = host.getSourceFile.bind(host);
  host.getSourceFile = (fileName, languageVersion) => {
    if (!fileName.endsWith(contracts)) return readFile(fileName, languageVersion);
    return ts.createSourceFile(fileName, rewrite(ts.sys.readFile(fileName) ?? ''), languageVersion);
  };
  const program = ts.createProgram([contracts, checker], options, host);
  return ts.getPreEmitDiagnostics(program).map((d) => `${d.file?.fileName ?? ''}: TS${d.code}`);
}

function withNewKind(type: string): (source: string) => string {
  return (source) => {
    const rewritten = source.replace(`export type ${type} =`, `export type ${type} = { kind: 'added_later' } |`);
    if (rewritten === source) throw new Error(`${type} not found in ${contracts}`);
    return rewritten;
  };
}

// TS2366: the function can end without returning, because a kind is not handled.
describe('a new kind that nobody handles does not compile', () => {
  it('compiles as it is', () => {
    expect(typeErrors((source) => source)).toEqual([]);
  });

  it('breaks on a new prompt', () => {
    expect(typeErrors(withNewKind('Prompt'))).toEqual([`${contracts}: TS2366`]);
  });

  it('breaks on a new answerSpec', () => {
    expect(typeErrors(withNewKind('AnswerSpec'))).toEqual([`${checker}: TS2366`]);
  });
});

describe('describePrompt', () => {
  it('returns a translation key and the values, not text', () => {
    const question: Question = {
      skillTag: 'add_carry_2d',
      prompt: { kind: 'operation', operator: 'add', left: 47, right: 38 },
      answerSpec: { kind: 'exact_number', value: 85 },
    };
    expect(describePrompt(question.prompt)).toEqual({ key: 'prompt.add', values: { left: 47, right: 38 } });
  });

  it('describes a chain with the messages of its operations, one inside another', () => {
    const chain = describePrompt({
      kind: 'chain',
      first: { kind: 'operation', operator: 'multiply', left: 8, right: 7 },
      steps: [
        { operator: 'subtract', right: 19 },
        { operator: 'add', right: 6 },
      ],
    });
    const product = { key: 'prompt.multiply', values: { left: 8, right: 7 } };
    const difference = { key: 'prompt.subtract', values: { left: product, right: 19 } };
    expect(chain).toEqual({ key: 'prompt.add', values: { left: difference, right: 6 } });
  });
});

// Type checks: they fail in `npm run typecheck`, not while the tests run.
describe('Attempt', () => {
  it('has an errorType only when the answer is wrong', () => {
    expectTypeOf<Extract<Attempt, { isCorrect: true }>['errorType']>().toEqualTypeOf<null>();
    expectTypeOf<Extract<Attempt, { isCorrect: false }>['errorType']>().toEqualTypeOf<ErrorType>();
  });
});
