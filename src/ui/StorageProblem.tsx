import type { StorageFailure } from '../storage/database';
import type { MessageKey } from './i18n/translator';
import { useI18n } from './i18n/useI18n';
import { storageProblem } from './screenText';
import { Texts } from './Texts';

interface Props {
  /** What did not happen. */
  what: MessageKey;
  failure: StorageFailure;
  onRetry(): void;
}

export function StorageProblem({ what, failure, onRetry }: Props) {
  const { text } = useI18n();
  return (
    <div className="problem" role="alert">
      <p className="prose">
        <Texts texts={storageProblem(what, failure)} />
      </p>
      <button type="button" onClick={onRetry}>
        {text('storage.retry')}
      </button>
    </div>
  );
}
