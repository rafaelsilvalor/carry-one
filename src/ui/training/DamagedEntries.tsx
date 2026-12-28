import { useI18n } from '../i18n/useI18n';

/** They stay on the device, and the progress goes without them: docs/adr/0020. */
export function DamagedEntries({ count }: { count: number }) {
  const { text } = useI18n();
  return count === 0 ? null : <p className="prose training-notice">{text('training.damaged', { count })}</p>;
}
