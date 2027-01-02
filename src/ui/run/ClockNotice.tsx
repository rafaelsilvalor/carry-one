import { useI18n } from '../i18n/useI18n';

/** That the run is being measured and did not stop, for who opened something over it. */
export function ClockNotice() {
  const { text } = useI18n();
  return (
    <span className="clock-notice">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3.5 2" />
      </svg>
      {text('pause.running')}
    </span>
  );
}
