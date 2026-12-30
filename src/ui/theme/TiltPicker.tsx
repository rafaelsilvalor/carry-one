import type { MessageKey } from '../i18n/translator';
import { useI18n } from '../i18n/useI18n';
import type { Tilt } from './tilts';
import { useTheme } from './useTheme';

const names: Record<Tilt, MessageKey> = {
  deg4: 'tilt.deg4',
  deg10: 'tilt.deg10',
  frame: 'tilt.frame',
  straight: 'tilt.straight',
};

/** Only there while the theme draws bands on this screen, and has more than one way to lean them. */
export function TiltPicker() {
  const { text } = useI18n();
  const { tilts, tilt, setTilt } = useTheme();
  if (tilts.length < 2) return null;
  return (
    <label>
      {text('tilt.label')}{' '}
      <select value={tilt} onChange={(event) => setTilt(event.target.value)}>
        {tilts.map((id) => (
          <option key={id} value={id}>
            {text(names[id])}
          </option>
        ))}
      </select>
    </label>
  );
}
