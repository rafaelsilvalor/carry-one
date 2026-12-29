import { useI18n } from '../i18n/useI18n';
import { useTheme } from './useTheme';

/** Nothing to choose, nothing on the screen: it only appears with two themes or more. */
export function ThemePicker() {
  const { text, pick } = useI18n();
  const { themes, theme, setThemeId } = useTheme();
  if (themes.length < 2) return null;
  return (
    <label>
      {text('theme.label')}{' '}
      <select value={theme?.id} onChange={(event) => setThemeId(event.target.value)}>
        {themes.map(({ id, name }) => (
          <option key={id} value={id}>
            {pick(name)}
          </option>
        ))}
      </select>
    </label>
  );
}
