import { z } from 'zod';
import { skillTags } from '../engine/questionList';
import type { FormatError, FormatErrorReason, ScenarioError } from './errors';

// With these ceilings, points × speed × streak, with both multipliers in hundredths, is at most
// 1e14, and whole numbers are exact up to about 9e15. The bonus is not in this product: scoring
// rounds each hit first, and applies the bonus to the total of the run.
const maxPoints = 1_000_000;
const maxRefMs = 3_600_000;
const maxMultiplier = 100;

const idPattern = '[a-z0-9]+(?:-[a-z0-9]+)*';
export const extendsPattern = new RegExp(`^(${idPattern})@([1-9][0-9]*)$`);
const localePattern = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;

export const idFormat = z.string().regex(new RegExp(`^${idPattern}$`));
const positiveInt = z.int().min(1);
const text = z.string().regex(/\S/);

interface Refusal {
  reason: FormatErrorReason;
  limit?: FormatError['limit'];
  /** The same conflict seen from the other field of the same object. */
  other?: { key: string; reason: FormatErrorReason; limit: number };
}

function refuse(reason: FormatErrorReason, limit?: FormatError['limit'], other?: Refusal['other']) {
  return { params: { reason, limit, other } };
}

/** Scoring counts in whole hundredths, so 1.255 has no exact place there. */
function hundredths(min: number, max: number) {
  return z
    .number()
    .min(min)
    .max(max)
    .refine((value) => Math.round(value * 100) / 100 === value, refuse('not_hundredths', 0.01));
}

/** English is what the game shows when the language of the player is missing. */
export const localizedText = z
  .unknown()
  // Before Zod reads the object, because it drops a `__proto__` key without an error.
  .superRefine((texts, context) => {
    if (typeof texts !== 'object' || texts === null || Array.isArray(texts)) return;
    for (const locale of Object.keys(texts)) {
      if (localePattern.test(locale)) continue;
      context.addIssue({ code: 'custom', path: [locale], ...refuse('wrong_format', localePattern.source) });
    }
  })
  .pipe(z.object({ en: text }).catchall(text));

const rung = z.strictObject({
  skills: z
    .array(z.enum(skillTags))
    .min(1)
    .superRefine((skills, context) => {
      skills.forEach((skill, index) => {
        if (skills.indexOf(skill) < index) context.addIssue({ code: 'custom', path: [index], ...refuse('repeated') });
      });
    }),
  points: positiveInt.max(maxPoints),
  refMs: positiveInt.max(maxRefMs),
});

const speed = z
  .strictObject({
    min: hundredths(0.01, maxMultiplier),
    max: hundredths(0.01, maxMultiplier),
    // At 1 there would be no time left for the multiplier to fall from max to min.
    fullAt: hundredths(0, 0.99),
  })
  .superRefine(({ min, max }, context) => {
    if (max >= min) return;
    const other = { key: 'min', reason: 'above_max', limit: max } as const;
    context.addIssue({ code: 'custom', path: ['max'], ...refuse('below_min', min, other) });
  });

const accuracy = z
  .array(z.strictObject({ from: hundredths(0, 1), bonus: hundredths(0, maxMultiplier) }))
  .superRefine((bonuses, context) => {
    bonuses.forEach((current, index) => {
      const previous = bonuses[index - 1];
      if (previous === undefined) return;
      if (current.from === previous.from) {
        context.addIssue({ code: 'custom', path: [index, 'from'], ...refuse('repeated') });
      } else if (current.from < previous.from) {
        context.addIssue({ code: 'custom', path: [index, 'from'], ...refuse('below_min', previous.from) });
      }
      if (current.bonus < previous.bonus) {
        context.addIssue({ code: 'custom', path: [index, 'bonus'], ...refuse('below_min', previous.bonus) });
      }
    });
  });

/** What a run follows. Only these fields are inherited and enter the fingerprint. */
const rulesFormat = z.strictObject({
  run: z.literal('climb'),
  rungs: z.array(rung).min(1),
  levelUp: z.strictObject({ hits: positiveInt }),
  end: z.strictObject({ mistakes: positiveInt, atTop: z.boolean() }),
  scoring: z.strictObject({
    speed,
    streak: z.strictObject({
      every: positiveInt,
      step: hundredths(0, maxMultiplier),
      max: hundredths(1, maxMultiplier),
    }),
    accuracy,
  }),
});

const scenarioFormat = z.strictObject({
  schema: z.literal(1),
  id: idFormat,
  version: positiveInt,
  author: text,
  name: localizedText,
  description: localizedText,
  difficulty: positiveInt,
  ...rulesFormat.shape,
});

export type ScenarioData = z.infer<typeof scenarioFormat>;
export type ScenarioRules = z.infer<typeof rulesFormat>;

// Derived from the format, so a new rule cannot be left out of the fingerprint.
const onlyRules = rulesFormat.strip();

export function rulesOf(scenario: ScenarioData): ScenarioRules {
  return onlyRules.parse(scenario);
}

/** The resolved data, or its problems. `written` is the file itself, without what it inherited. */
export function validate(data: object, scenarioId: string, written: object = data): ScenarioData | ScenarioError[] {
  const result = scenarioFormat.safeParse(data);
  if (result.success) return result.data;
  return errorsIn(result.error, data, written).map((error) => ({ scenarioId, ...error }));
}

/**
 * The problems Zod found in `data`, one for each field. Themes use it too. `written` is what the file
 * itself has, without what it inherited, so an error points at something its author can find.
 */
export function errorsIn(found: z.ZodError, data: unknown, written: unknown = data): FormatError[] {
  const errors = new Map<string, FormatError>();
  for (const error of found.issues.flatMap((issue) => toErrors(issue, data, written))) {
    const earlier = errors.get(error.path);
    // Zod checks its own limits before ours, so between two of the same kind the last is the tighter.
    if (earlier === undefined || earlier.reason === error.reason) errors.set(error.path, error);
  }
  return [...errors.values()];
}

function toErrors(issue: z.core.$ZodIssue, data: unknown, written: unknown): FormatError[] {
  const value = valueAt(data, issue.path);
  function error(reason: FormatErrorReason, limit?: FormatError['limit'], path = issue.path): FormatError {
    const found = valueAt(data, path);
    return {
      path: pathText(path),
      reason,
      ...(found === undefined ? {} : { value: found }),
      ...(limit === undefined ? {} : { limit }),
    };
  }

  if (issue.code === 'unrecognized_keys') return issue.keys.map((key) => error('unknown_key', undefined, [...issue.path, key]));
  if (value === undefined) return [error('missing')];
  switch (issue.code) {
    case 'invalid_type':
      return [error('wrong_type', issue.expected)];
    case 'too_small':
      return [error('below_min', Number(issue.minimum))];
    case 'too_big':
      return [error('above_max', Number(issue.maximum))];
    case 'invalid_format':
      return [error('wrong_format', issue.pattern)];
    case 'invalid_value':
      return [error('not_allowed', issue.values.map(String))];
    case 'custom': {
      const { reason, limit, other } = issue.params as unknown as Refusal;
      if (other === undefined || valueAt(written, issue.path) !== undefined) return [error(reason, limit)];
      return [error(other.reason, other.limit, [...issue.path.slice(0, -1), other.key])];
    }
    default:
      throw new Error(`The format has a rule without an error: ${issue.code}`);
  }
}

function valueAt(data: unknown, path: readonly PropertyKey[]): unknown {
  return path.reduce<unknown>(
    (value, key) =>
      typeof value === 'object' && value !== null ? Object.getOwnPropertyDescriptor(value, key)?.value : undefined,
    data,
  );
}

function pathText(path: readonly PropertyKey[]): string {
  return path.reduce<string>((parent, key) => {
    if (typeof key === 'number') return `${parent}[${key}]`;
    return parent === '' ? String(key) : `${parent}.${String(key)}`;
  }, '');
}
