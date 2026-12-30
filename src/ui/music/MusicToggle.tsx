import { useI18n } from '../i18n/useI18n';
import { useMusic } from './useMusic';

interface Props {
  className?: string;
  /** Shows only the icon. The name stays for screen readers. */
  compact?: boolean;
}

export function MusicToggle({ className, compact = false }: Props) {
  const { text } = useI18n();
  const { choice, choose } = useMusic();
  return (
    <button type="button" className={className} aria-pressed={choice.isOn} onClick={() => choose({ ...choice, isOn: !choice.isOn })}>
      <svg
        viewBox="0 0 24 24"
        width="1.2em"
        height="1.2em"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        style={{ verticalAlign: 'middle' }}
        aria-hidden="true"
      >
        <path d="M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z" />
        {choice.isOn ? null : <path d="M2 2l20 20" />}
      </svg>{' '}
      <span className={compact ? 'sr-only' : undefined}>{text('music.label')}</span>
    </button>
  );
}
