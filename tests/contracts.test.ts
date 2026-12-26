import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { describePrompt, type Question } from '../src/core/engine/question';
import type { Attempt } from '../src/core/telemetry/attempt';

const contracts = 'src/core/engine/question.ts';
const checker = 'src/core/validators/checkAnswer.ts';

/** Type errors in the core after rewriting the contracts file in memory. */
function typeErrors(rewrite: (source: string) => string): string[] {
  const options: ts.CompilerOptions = {
    strict: true,
    noEmit: true,
    target: ts.ScriptTarget.ES2023,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    types: [],
  };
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
});

describe('Attempt', () => {
  const answered = {
    skillTag: 'add_carry_2d',
    latencyMs: 4200,
    firstKeyMs: 2900,
    typed: '75',
    inputSource: 'on_screen_keypad',
  } as const;

  // Checked by `npm run typecheck`: an unused @ts-expect-error is an error too.
  it('has an errorType only when the answer is wrong', () => {
    const wrong: Attempt = { ...answered, isCorrect: false, errorType: 'missed_carry' };
    const right: Attempt = { ...answered, typed: '85', isCorrect: true, errorType: null };
    // @ts-expect-error a wrong answer needs an errorType
    const unexplained: Attempt = { ...answered, isCorrect: false, errorType: null };
    // @ts-expect-error a right answer has no errorType
    const contradictory: Attempt = { ...answered, isCorrect: true, errorType: 'unknown' };
    expect([wrong, right, unexplained, contradictory]).toHaveLength(4);
  });
});
