import { useCallback, useEffect, useRef, useState } from 'react';
import type { TrainingScenario } from '../../core/scenario/loadScenario';
import type { StorageFailure } from '../../storage/database';
import type { KnownProgress } from '../../storage/training';
import { failureOf } from '../screenText';
import { loadProgress, type TrainingKept } from './keepTraining';

export interface Held {
  /** The progress that holds, with what could not be saved. `null` when it cannot be read. */
  known: KnownProgress | null;
  /** The first thing that went wrong, or `null`. */
  failure: { of: 'save' | 'read'; reason: StorageFailure } | null;
}

export interface KeptOnScreen {
  /** `null` until what was just played is kept and the progress is read again. */
  held: Held | null;
  mayLose: boolean;
  /** Tries again what failed. */
  retry(): void;
  /** Keeps one more thing, as an accepted offer, and reads the progress again. */
  keepMore(keeping: Promise<TrainingKept>): void;
  /**
   * Resolves once everything is kept: true when the screen can close. False is a failure that nobody has
   * seen yet, which is shown first.
   */
  isSettled(): Promise<boolean>;
}

/** What the end of a run and of a placement test know from the storage, and never from the run in memory. */
export function useKept(scenario: TrainingScenario, first: Promise<TrainingKept>): KeptOnScreen {
  const [keeping, setKeeping] = useState(first);
  const [held, setHeld] = useState<Held | null>(null);
  const [mayLose, setMayLose] = useState(false);
  /** The failure on the screen, for `isSettled`, which goes on after a render. */
  const seen = useRef<TrainingKept | null>(null);

  useEffect(() => {
    let isCurrent = true;
    void keeping.then(async (kept) => {
      const next = await readHeld(scenario, kept);
      if (!isCurrent) return;
      seen.current = kept;
      setHeld(next);
      if ((await kept.mayLose) && isCurrent) setMayLose(true);
    });
    return () => {
      isCurrent = false;
    };
  }, [keeping, scenario]);

  const keepMore = useCallback((next: Promise<TrainingKept>) => {
    // What is known stays on the screen meanwhile, or everything would move twice.
    setHeld((before) => before && { ...before, failure: null });
    setKeeping(next);
  }, []);

  return {
    held,
    mayLose,
    keepMore,
    retry: () => keepMore(keeping.then((failed) => failed.retry())),
    async isSettled() {
      const before = seen.current;
      const kept = await keeping;
      return kept.failure === null || kept === before;
    },
  };
}

async function readHeld(scenario: TrainingScenario, { failure }: TrainingKept): Promise<Held> {
  const unsaved = failure === null ? null : ({ of: 'save', reason: failure } as const);
  try {
    return { known: await loadProgress(scenario), failure: unsaved };
  } catch (error) {
    return { known: null, failure: unsaved ?? { of: 'read', reason: failureOf(error) } };
  }
}
