import { useI18n } from '../i18n/useI18n';
import { useSound } from './useSound';

interface Props {
  className?: string;
  /** Shows only the icon. The name stays for screen readers. */
  compact?: boolean;
}

export function SoundToggle({ className, compact = false }: Props) {
  const { text } = useI18n();
  const { isOn, setOn } = useSound();
  return (
    <button type="button" className={className} aria-pressed={isOn} onClick={() => setOn(!isOn)}>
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
        <path d={isOn ? 'M3 9v6h4l5 4V5L7 9zM16 9q2 3 0 6M19 6q4 6 0 12' : 'M3 9v6h4l5 4V5L7 9zM16 9l6 6m0-6-6 6'} />
      </svg>{' '}
      <span className={compact ? 'sr-only' : undefined}>{text('sound.label')}</span>
    </button>
  );
}
