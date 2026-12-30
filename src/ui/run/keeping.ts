import type { Question } from '../../core/engine/question';
import { slotsOf, type Tool } from '../../core/engine/tools';
import type { KeptNumber } from '../../core/telemetry/attempt';

/** The numbers that the person kept in one question. How they are drawn is not known here. */
export interface Keeping {
  /** Every one, in order, also those taken off. It goes with the answer. */
  all: readonly KeptNumber[];
  /** Which of `all` are on the screen. Their place in `all` names them, and never changes. */
  shown: readonly number[];
}

export const nothingKept: Keeping = { all: [], shown: [] };

export interface ShownNumber {
  id: number;
  value: number;
}

export function shownNumbers({ all, shown }: Keeping): ShownNumber[] {
  return shown.flatMap((id) => {
    const kept = all[id];
    return kept === undefined ? [] : [{ id, value: kept.value }];
  });
}

/** Returns the same one when there is no number or no room for it. */
export function keepNumber(keeping: Keeping, typed: string, tool: Tool | undefined, { prompt }: Question): Keeping {
  if (typed === '' || tool === undefined || keeping.shown.length >= slotsOf(tool, prompt)) return keeping;
  return { all: [...keeping.all, { value: Number(typed), tool }], shown: [...keeping.shown, keeping.all.length] };
}

/** Without an id, it is the last one. Returns the same one when it is not on the screen. */
export function dropNumber(keeping: Keeping, id = keeping.shown.at(-1)): Keeping {
  if (id === undefined || !keeping.shown.includes(id)) return keeping;
  return { ...keeping, shown: keeping.shown.filter((other) => other !== id) };
}
