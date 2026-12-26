import { LANGUAGES, type Language } from "@jyn-restaurant/shared";
import { create } from "zustand";
import { en } from "./en";
import { pl, type Messages } from "./pl";

export type { Messages };

export const messages: Record<Language, Messages> = { pl, en };

const STORAGE_KEY = "language";
const isLanguage = (value: unknown): value is Language => (LANGUAGES as readonly unknown[]).includes(value);

function preferredLanguage(): Language {
  return navigator.languages.map((tag) => tag.slice(0, 2).toLowerCase()).find(isLanguage) ?? "en";
}

function initialLanguage(): Language {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (isLanguage(saved)) return saved;
  } catch {}
  return preferredLanguage();
}

const useLanguageStore = create<{ language: Language }>(() => ({ language: initialLanguage() }));

function applyToDocument(language: Language) {
  document.documentElement.lang = language;
  document.title = messages[language].documentTitle;
  document.querySelector<HTMLMetaElement>('meta[name="description"]')!.content = messages[language].documentDescription;
}
applyToDocument(useLanguageStore.getState().language);
useLanguageStore.subscribe(({ language }) => applyToDocument(language));

addEventListener("storage", (event) => {
  if (event.key !== STORAGE_KEY && event.key !== null) return;
  useLanguageStore.setState({ language: isLanguage(event.newValue) ? event.newValue : preferredLanguage() });
});

export function setLanguage(language: Language) {
  useLanguageStore.setState({ language });
  try {
    localStorage.setItem(STORAGE_KEY, language);
  } catch {}
}

export function useI18n() {
  const language = useLanguageStore((state) => state.language);
  return { language, text: messages[language] };
}
