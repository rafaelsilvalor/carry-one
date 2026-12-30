import { z } from 'zod';
import { runFormat, type StoredRun } from './runFormat';
import { trainingFormat, type StoredTraining } from './trainingFormat';

/**
 * Raise it when this format changes: files already exported keep the old number, and a game from
 * before the change says that the file is from another version. 2 has the areas after
 * subtraction. 3 has the day and the order of a run, and the Training. 4 has the look
 * that a run was played with.
 */
const schema = 4;
/** The format of now reads all of these. */
const readable = [1, 2, 3, schema];
const fileFormat = z.strictObject({
  schema: z.literal(readable),
  runs: z.array(runFormat),
  training: z.array(trainingFormat).optional(),
});

export interface HistoryFile {
  runs: StoredRun[];
  training: StoredTraining[];
}

export interface ImportError {
  /** As in `runs[2].endedAt`. Empty when the problem is the whole file. */
  path: string;
  /** `other_schema` is a file from another version of the game. */
  reason: 'not_json' | 'other_schema' | 'invalid';
}

export function writeFile({ runs, training }: HistoryFile): string {
  return JSON.stringify({ schema, runs, ...(training.length === 0 ? {} : { training }) });
}

/** Null when there are so many errors that listing them overflows the stack. */
function checkFile(data: unknown) {
  try {
    return fileFormat.safeParse(data);
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}

export function readFile(text: string): HistoryFile | { errors: ImportError[] } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { errors: [{ path: '', reason: 'not_json' }] };
  }
  const file = checkFile(data);
  if (file === null) return { errors: [{ path: '', reason: 'invalid' }] };
  if (file.success) return { runs: file.data.runs, training: file.data.training ?? [] };
  const other = z.object({ schema: z.number() }).safeParse(data);
  if (other.success && !readable.includes(other.data.schema)) return { errors: [{ path: 'schema', reason: 'other_schema' }] };
  // One value can break two limits.
  const paths = new Set(file.error.issues.map((issue) => z.core.toDotPath(issue.path)));
  return { errors: [...paths].map((path) => ({ path, reason: 'invalid' })) };
}
