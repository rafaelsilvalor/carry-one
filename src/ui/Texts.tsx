import { useI18n } from './i18n/useI18n';
import type { ScreenText } from './screenText';

/** Sentences of one message, one after the other. */
export function Texts({ texts }: { texts: readonly ScreenText[] }) {
  const { text } = useI18n();
  return texts.map(({ key, values }) => text(key, values)).join(' ');
}
