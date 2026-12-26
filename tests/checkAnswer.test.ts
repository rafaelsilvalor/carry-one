import { describe, expect, it } from 'vitest';
import { checkAnswer } from '../src/core/validators/checkAnswer';

describe('checkAnswer with exact_number', () => {
  const spec = { kind: 'exact_number', value: 85 } as const;

  it('accepts the right number', () => {
    expect(checkAnswer(spec, '85')).toBe('correct');
  });

  it('rejects another number', () => {
    expect(checkAnswer(spec, '75')).toBe('wrong');
  });

  it.each(['085', '00085'])('accepts leading zeros: %s', (typed) => {
    expect(checkAnswer(spec, typed)).toBe('correct');
  });

  it('keeps the zeros that are part of the number', () => {
    expect(checkAnswer({ kind: 'exact_number', value: 100 }, '0100')).toBe('correct');
    expect(checkAnswer({ kind: 'exact_number', value: 100 }, '1')).toBe('wrong');
  });

  it.each(['', '   '])('does not count an empty answer: "%s"', (typed) => {
    expect(checkAnswer(spec, typed)).toBe('no_answer');
  });

  it('counts a typed zero as an answer', () => {
    expect(checkAnswer(spec, '0')).toBe('wrong');
  });

  it.each(['1e2', '0x64', '100.0', '+100'])('accepts only digits: %s', (typed) => {
    expect(checkAnswer({ kind: 'exact_number', value: 100 }, typed)).toBe('wrong');
  });
});
