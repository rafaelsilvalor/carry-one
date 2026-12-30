import type { Question } from '../../core/engine/question';
import { slotsOf, type Tool } from '../../core/engine/tools';
import type { KeptNumber } from '../../core/telemetry/attempt';

/** The numbers that the person kept in one question. How they are drawn is not known here. */
export interface Keeping {
  /** Every one, in order, also those taken off. It goes with the answer. */
  all: readonly KeptNumber[];
  /** The ones on the screen, in the order they were kept. */
  shown: readonly Shown[];
}

interface Shown {
  /** Its position in `all`, which never changes. */
  id: number;
  /** Where it is on the screen, from 0. It stays there when another leaves. */
  place: number;
}

export const nothingKept: Keeping = { all: [], shown: [] };

export interface ShownNumber extends Shown {
  value: number;
}

export function shownNumbers({ all, shown }: Keeping): ShownNumber[] {
  return shown.flatMap((where) => {
    const kept = all[where.id];
    return kept === undefined ? [] : [{ ...where, value: kept.value }];
  });
}

/** It goes to the first free place. Returns the same one when there is no number or no room for it. */
export function keepNumber(keeping: Keeping, typed: string, tool: Tool | undefined, { prompt }: Question): Keeping {
  if (typed === '' || tool === undefined || keeping.shown.length >= slotsOf(tool, prompt)) return keeping;
  const { all, shown } = keeping;
  let place = 0;
  while (shown.some((other) => other.place === place)) place += 1;
  return { all: [...all, { value: Number(typed), tool }], shown: [...shown, { id: all.length, place }] };
}

/** Without an id, it is the last one. Returns the same one when it is not on the screen. */
export function dropNumber(keeping: Keeping, id = keeping.shown.at(-1)?.id): Keeping {
  if (!keeping.shown.some((other) => other.id === id)) return keeping;
  return { ...keeping, shown: keeping.shown.filter((other) => other.id !== id) };
}

/** Only from the screen. Returns the same one when there is none. */
export function clearNumbers(keeping: Keeping): Keeping {
  return keeping.shown.length === 0 ? keeping : { ...keeping, shown: [] };
}
