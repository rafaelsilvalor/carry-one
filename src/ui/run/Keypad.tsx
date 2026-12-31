import { memo } from 'react';
import { useI18n } from '../i18n/useI18n';

export type Key = 'erase' | 'confirm' | (string & {});

interface Props {
  onPress(key: Key): void;
}

const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export const Keypad = memo(function Keypad({ onPress }: Props) {
  const { text } = useI18n();
  const press = (key: Key) => ({
    type: 'button' as const,
    // On the way down, because two thumbs that overlap give no click, and the digit would be lost.
    onPointerDown: (event: React.PointerEvent) => {
      if (event.button === 0) onPress(key);
    },
    // Without a pointer: the keyboard or a screen reader.
    onClick: (event: React.MouseEvent) => {
      if (event.detail === 0) onPress(key);
    },
  });
  return (
    <div className="run-keys" role="group" aria-label={text('run.keypad')}>
      {digits.map((digit) => (
        <button key={digit} {...press(digit)}>
          {digit}
        </button>
      ))}
      <button className="run-erase" aria-label={text('run.erase')} {...press('erase')}>
        <EraseIcon />
      </button>
      <button className="run-zero" {...press('0')}>
        0
      </button>
      <button className="run-confirm" {...press('confirm')}>
        {text('run.confirm')}
      </button>
    </div>
  );
});

export function EraseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9 5h12v14H9l-7-7zM12 9l6 6m0-6-6 6" />
    </svg>
  );
}
