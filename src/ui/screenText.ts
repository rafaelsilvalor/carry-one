import { StorageError, type StorageFailure } from '../storage/database';
import type { MessageKey } from './i18n/translator';

/** A text still to be translated, so what a screen says can be tested without the screen. */
export interface ScreenText {
  key: MessageKey;
  values?: Record<string, number>;
}

export function failureOf(error: unknown): StorageFailure {
  return error instanceof StorageError ? error.reason : 'failed';
}

/** What did not happen, and then why and what to do about it. */
export function storageProblem(what: MessageKey, reason: StorageFailure): ScreenText[] {
  return [{ key: what }, { key: `storage.${reason}` }];
}
