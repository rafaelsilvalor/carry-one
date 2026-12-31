import { useI18n } from '../i18n/useI18n';
import './navigation.css';
import { usePadInUse } from './padInUse';

/** What A and B do, only while a pad is in use. A dialog covers the ones of the page, so it has its own. */
export function PadHints() {
  const { text } = useI18n();
  if (!usePadInUse()) return null;
  return (
    <p className="pad-hints" aria-hidden="true">
      <span>
        <kbd>A</kbd> {text('pad.choose')}
      </span>
      <span className="pad-back">
        <kbd>B</kbd> {text('pad.back')}
      </span>
    </p>
  );
}
