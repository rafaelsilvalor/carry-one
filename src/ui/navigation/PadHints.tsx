import { useI18n } from '../i18n/useI18n';
import './navigation.css';
import { PadGlyph } from './PadGlyph';
import { usePadInUse } from './padInUse';

/** What A and B do, only while a pad is in use. A dialog covers the ones of the page, so it has its own. */
export function PadHints() {
  const { text } = useI18n();
  if (!usePadInUse()) return null;
  return (
    <p className="pad-hints" aria-hidden="true">
      <span>
        <PadGlyph button="a" /> {text('pad.choose')}
      </span>
      <span className="pad-back">
        <PadGlyph button="b" /> {text('pad.back')}
      </span>
    </p>
  );
}
