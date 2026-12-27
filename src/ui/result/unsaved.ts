/** What failed to save, of any kind of run. Each later save tries it again, until the page closes. */
const unsaved = new Map<string, () => Promise<void>>();

/** `id` is the same when the same run is held again. */
export function hold(id: string, save: () => Promise<void>): void {
  unsaved.set(id, save);
}

export function release(id: string): void {
  unsaved.delete(id);
}

/** Never rejects: what fails again stays for the next time, and does not stop the run that just ended. */
export async function saveEarlier(exceptId?: string): Promise<void> {
  for (const [id, save] of unsaved) {
    if (id === exceptId) continue;
    try {
      await save();
      release(id);
    } catch {
      // It stays held.
    }
  }
}
