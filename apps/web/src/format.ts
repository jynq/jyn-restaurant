import type { Language } from "@jyn-restaurant/shared";
import type { Messages } from "./i18n";

const LOCALES: Record<Language, string> = { pl: "pl-PL", en: "en-GB" };

export const formatTime = (timestamp: number, language: Language) =>
  new Date(timestamp).toLocaleTimeString(LOCALES[language], { hour: "2-digit", minute: "2-digit" });

export function formatAge(timestamp: number, now: number, text: Messages) {
  const minutes = Math.floor((now - timestamp) / 60_000);
  if (minutes < 1) return text.now;
  return minutes < 60 ? text.minutes(minutes) : text.hours(Math.floor(minutes / 60));
}
