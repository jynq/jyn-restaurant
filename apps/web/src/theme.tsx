import { useI18n } from "./i18n";
import { revealTheme } from "./revealTheme";

const STORAGE_KEY = "wyglad";
const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')!;
const systemDark = matchMedia("(prefers-color-scheme: dark)");

const apply = (saved: string | null) => {
  meta.content = saved === "dark" || saved === "light" ? saved : "light dark";
};

addEventListener("storage", (event) => {
  if (event.key === STORAGE_KEY || event.key === null) apply(event.key === null ? null : event.newValue);
});

function toggle(origin: Element) {
  const system = systemDark.matches ? "dark" : "light";
  const shown = meta.content === "light dark" ? system : meta.content;
  const target = shown === "dark" ? "light" : "dark";
  try {
    localStorage.setItem(STORAGE_KEY, target);
  } catch {}
  revealTheme(origin, () => apply(target));
}

export function ThemeToggle() {
  const { text } = useI18n();
  return (
    <button type="button" className="theme" onClick={(event) => toggle(event.currentTarget)}>
      <span className="to-dark">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z" /></svg>
        <span className="hidden-text">{text.darkTheme}</span>
      </span>
      <span className="to-light">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
        <span className="hidden-text">{text.lightTheme}</span>
      </span>
    </button>
  );
}
