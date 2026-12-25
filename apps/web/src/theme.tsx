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

/** Widoczny jest tylko jeden napis, wybiera go CSS, więc zgadza się też po zmianie ustawienia systemu. */
export function ThemeToggle({ className }: { className: string }) {
  return (
    <button type="button" className={`theme ${className}`} onClick={toggle}>
      <span className="to-dark">Ciemny wygląd</span>
      <span className="to-light">Jasny wygląd</span>
    </button>
  );
}
