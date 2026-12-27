export type Persistence = 'granted' | 'denied' | 'unsupported';

/**
 * Asks the browser not to delete the runs when space runs out. Firefox may ask the person, so call
 * it when there is something to keep.
 */
export async function askToKeepData(): Promise<Persistence> {
  // The types promise it, but outside HTTPS the browser hides it.
  const storage = navigator.storage as Partial<StorageManager> | undefined;
  if (storage?.persist === undefined) return 'unsupported';
  // What the browser already promised is not asked again.
  if (await storage.persisted?.().catch(() => false)) return 'granted';
  try {
    return (await storage.persist()) ? 'granted' : 'denied';
  } catch {
    return 'denied';
  }
}
