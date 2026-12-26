import { useI18n } from './i18n/useI18n';
import { LanguagePicker } from './LanguagePicker';

export function App() {
  const { text } = useI18n();
  return (
    <main>
      <h1>{text('app.name')}</h1>
      <LanguagePicker />
    </main>
  );
}
