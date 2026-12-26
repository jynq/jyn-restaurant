import { LANGUAGES } from "@jyn-restaurant/shared";
import { messages, setLanguage, useI18n } from "./i18n";

export function LanguageToggle() {
  const { language } = useI18n();
  const next = LANGUAGES[(LANGUAGES.indexOf(language) + 1) % LANGUAGES.length];
  return (
    <button type="button" className="language" lang={next} aria-label={`${next.toUpperCase()}: ${messages[next].switchLanguage}`} onClick={() => setLanguage(next)}>
      {next.toUpperCase()}
    </button>
  );
}
