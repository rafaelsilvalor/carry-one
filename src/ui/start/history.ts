import { askToKeepData } from '../../storage/persistence';
import type { ImportError } from '../../storage/runFormat';
import { exportRuns, hasRuns, importRuns, type Imported } from '../../storage/runs';
import type { MessageKey } from '../i18n/translator';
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

/** Joins the file to the history, and says how it went. It never rejects. */
export async function importHistory(file: Pick<Blob, 'text'>): Promise<ScreenText[]> {
  let content: string;
  try {
    content = await file.text();
  } catch {
    return refusal('not_json');
  }
  try {
    const wasEmpty = !(await hasRuns());
    const imported = await importRuns(content);
    // Not awaited: the browser may ask the person. Nothing to warn about, since a copy exists.
    if (wasEmpty && imported.ok && imported.added > 0) void askToKeepData();
    return importReport(imported);
  } catch (error) {
    return storageProblem('history.importFailed', failureOf(error));
  }
}

/** Hands the file to `download`, and says how it went. It never rejects. */
export async function exportHistory(download: (name: string, text: string) => void): Promise<ScreenText[]> {
  try {
    if (!(await hasRuns())) return [{ key: 'history.nothingToExport' }];
    const { name, text } = await exportRuns(new Date());
    download(name, text);
    return [{ key: 'history.exported' }];
  } catch (error) {
    return storageProblem('history.exportFailed', failureOf(error));
  }
}
