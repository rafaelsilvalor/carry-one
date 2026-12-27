import { askToKeepData } from '../../storage/persistence';
import type { ImportError } from '../../storage/historyFile';
import { exportRuns, hasRuns, hasRunsBesidesTests, importRuns, type Imported } from '../../storage/runs';
import type { MessageKey } from '../i18n/translator';
import { heldEntries, saveEarlier } from '../result/unsaved';
import { failureOf, storageProblem, type ScreenText } from '../screenText';

const refusals: Record<ImportError['reason'], MessageKey> = {
  not_json: 'history.notJson',
  other_schema: 'history.otherSchema',
  invalid: 'history.invalid',
};

function refusal(reason: ImportError['reason']): ScreenText[] {
  return [{ key: 'history.importFailed' }, { key: refusals[reason] }];
}

export function importReport(imported: Imported): ScreenText[] {
  if (!imported.ok) return refusal(imported.errors[0]?.reason ?? 'invalid');
  const { added, unchanged, conflicting } = imported;
  if (added + unchanged + conflicting.length === 0) return [{ key: 'history.emptyFile' }];
  return [
    { key: 'history.added', values: { count: added } },
    ...(unchanged > 0 ? [{ key: 'history.unchanged', values: { count: unchanged } } as const] : []),
    ...(conflicting.length > 0
      ? [{ key: 'history.conflicting', values: { count: conflicting.length } } as const]
      : []),
  ];
}

export interface ImportedHistory {
  report: ScreenText[];
  /** True when these are the first runs here and the browser does not promise to keep them. */
  mayLose: Promise<boolean>;
}

/** Joins the file to the history, and says how it went. It never rejects. */
export async function importHistory(file: Pick<Blob, 'text'>): Promise<ImportedHistory> {
  const nothing = Promise.resolve(false);
  let content: string;
  try {
    content = await file.text();
  } catch {
    return { report: refusal('not_json'), mayLose: nothing };
  }
  try {
    const isNew = !(await hasRunsBesidesTests());
    const imported = await importRuns(content);
    const isFirst = isNew && imported.ok && imported.added > 0;
    return {
      report: importReport(imported),
      // Not awaited here: the browser may ask the person.
      mayLose: isFirst ? askToKeepData().then((answer) => answer !== 'granted') : nothing,
    };
  } catch (error) {
    return { report: storageProblem('history.importFailed', failureOf(error)), mayLose: nothing };
  }
}

/** Hands the file to `download`, and says how it went. It never rejects. */
export async function exportHistory(download: (name: string, text: string) => void): Promise<ScreenText[]> {
  try {
    await saveEarlier();
    // What still does not fit goes in the file: it may be the only copy left.
    const held = heldEntries();
    if (held.length === 0 && !(await hasRuns())) return [{ key: 'history.nothingToExport' }];
    const { name, text, unreadable } = await exportRuns(new Date(), held);
    download(name, text);
    if (unreadable === 0) return [{ key: 'history.exported' }];
    return [{ key: 'history.exported' }, { key: 'history.leftOut', values: { count: unreadable } }];
  } catch (error) {
    return storageProblem('history.exportFailed', failureOf(error));
  }
}
