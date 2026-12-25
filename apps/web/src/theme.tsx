/**
 * Wygląd idzie za ustawieniem telefonu lub komputera. Przycisk zapisuje wybór tylko wtedy, gdy różni się
 * od ustawienia systemu; powrót do niego kasuje zapis. Stan trzyma <meta name="color-scheme">, a kolory czyta z niego CSS.
 * Ten sam klucz czyta skrypt w index.html, żeby strona nie mignęła jasnym tłem.
 */
const KEY = "wyglad";
const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')!;
const systemDark = matchMedia("(prefers-color-scheme: dark)");

const apply = (saved: string | null) => {
  meta.content = saved === "dark" || saved === "light" ? saved : "light dark";
};

// Zmiana na stronie demo dociera tak do obu ramek, a w lokalu do drugiej karty.
addEventListener("storage", (e) => {
  if (e.key === KEY || e.key === null) apply(e.key === null ? null : e.newValue);
});

function toggle() {
  const system = systemDark.matches ? "dark" : "light";
  const shown = meta.content === "light dark" ? system : meta.content;
  const target = shown === "dark" ? "light" : "dark";
  const saved = target === system ? null : target;
  apply(saved);
  try {
    if (saved) localStorage.setItem(KEY, saved);
    else localStorage.removeItem(KEY);
  } catch {
    // zablokowany zapis: wygląd zmieni się do zamknięcia strony
  }
}

/** Widać jedną ikonkę, wybiera ją CSS, więc zgadza się też po zmianie ustawienia systemu. Napis jest dla czytników ekranu. */
export function ThemeToggle() {
  return (
    <button type="button" className="theme" onClick={toggle}>
      <span className="to-dark">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7Z" /></svg>
        <span className="hidden-text">Ciemny wygląd</span>
      </span>
      <span className="to-light">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2" /><path d="M12 2.5v2.3M12 19.2v2.3M2.5 12h2.3M19.2 12h2.3M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6" /></svg>
        <span className="hidden-text">Jasny wygląd</span>
      </span>
    </button>
  );
}
