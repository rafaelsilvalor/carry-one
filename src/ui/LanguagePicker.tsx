import { useI18n } from './i18n/useI18n';

export function LanguagePicker() {
  const { languages, locale, setLocale, text } = useI18n();
  return (
    <label>
      {text('language.label')}{' '}
      <select value={locale} onChange={(event) => setLocale(event.target.value)}>
        {languages.map((language) => (
          <option key={language.locale} value={language.locale} lang={language.locale}>
            {language.name}
          </option>
        ))}
      </select>
    </label>
  );
}
