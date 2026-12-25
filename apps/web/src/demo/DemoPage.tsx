import { useEffect, useMemo, useState } from "react";
import { renderSVG } from "uqr";
import { ApiError, checkRestaurant, createDemo } from "../api";
import { loadToken, saveToken } from "../kitchen/session";
import { ThemeToggle } from "../theme";
import { setSimulatedOnSite, simulatedOnSite } from "../simulation";

const TABLE = 7;
const DEMO_KEY = "demo";

/** Wraca do swojego demo po odświeżeniu, a gdy wygasło, zakłada nowe. */
async function openDemo(): Promise<string> {
  const saved = localStorage.getItem(DEMO_KEY);
  if (saved && loadToken(saved)) {
    try {
      await checkRestaurant(saved);
      return saved;
    } catch (e) {
      if ((e as ApiError).status !== 404) throw e;
    }
  }
  const { restaurant, token } = await createDemo();
  saveToken(restaurant, token);
  localStorage.setItem(DEMO_KEY, restaurant);
  return restaurant;
}
let opening: Promise<string> | null = null;

export default function DemoPage() {
  const [restaurant, setRestaurant] = useState<string | null>(null);
  const [error, setError] = useState("");

  const open = () => {
    setError("");
    // Jedna obietnica na stronę: podwójne uruchomienie efektu nie zakłada dwóch lokali.
    opening ??= openDemo().finally(() => (opening = null));
    opening.then(setRestaurant, (e: Error) => setError(e.message));
  };
  useEffect(open, []);

  if (error) {
    return <main className="message"><h1>Demo nie wystartowało</h1><p>{error}</p><button type="button" className="primary" onClick={open}>Spróbuj ponownie</button></main>;
  }
  return restaurant ? <Demo restaurant={restaurant} /> : <main className="message"><p role="status">Otwieramy restaurację…</p></main>;
}

function Demo({ restaurant }: { restaurant: string }) {
  const [side, setSide] = useState<"guest" | "kitchen">("guest");
  const [onSite, setOnSite] = useState(() => simulatedOnSite(restaurant));
  const menuUrl = `${location.origin}/menu?stolik=${TABLE}&lokal=${restaurant}`;
  const qr = useMemo(() => `data:image/svg+xml,${encodeURIComponent(renderSVG(menuUrl, { border: 2 }))}`, [menuUrl]);
  const isLocal = ["localhost", "127.0.0.1"].includes(location.hostname);

  const choose = (value: boolean) => {
    setSimulatedOnSite(restaurant, value);
    setOnSite(value);
  };
  return (
    <div className="demo" data-side={side}>
      <header>
        <h1>Menu QR</h1>
        <p>Zamów coś na telefonie gościa, a potem przyjmij zamówienie w kuchni.</p>
        <ThemeToggle className="ghost" />
      </header>
      <div className="switch" role="group" aria-label="Widok">
        <button type="button" aria-pressed={side === "guest"} onClick={() => setSide("guest")}>Telefon gościa</button>
        <button type="button" aria-pressed={side === "kitchen"} onClick={() => setSide("kitchen")}>Kuchnia</button>
      </div>
      <iframe className="phone" title="Telefon gościa" src={`/menu?stolik=${TABLE}&lokal=${restaurant}&podglad=1`} />
      <iframe className="tablet" title="Ekran kuchni" src={`/kuchnia?lokal=${restaurant}`} allow="autoplay; screen-wake-lock" />
      <footer>
        <fieldset>
          <legend>Gdzie jest telefon z podglądu?</legend>
          <label><input type="radio" name="site" checked={onSite} onChange={() => choose(true)} /> W Wi-Fi lokalu</label>
          <label><input type="radio" name="site" checked={!onSite} onChange={() => choose(false)} /> Poza lokalem</label>
          <p>{onSite ? "Kuchnia zobaczy „z lokalu”." : "Kuchnia zobaczy „sprawdź stolik”."}</p>
        </fieldset>
        <div className="qr">
          <img src={qr} alt="Kod QR do menu przy stoliku 7" width="132" height="132" />
          <p>
            Zeskanuj kod własnym telefonem. W tej samej sieci Wi-Fi co ten ekran zamówienie będzie „z lokalu”, a z internetu komórkowego „sprawdź stolik”.
            {isLocal && " Telefon nie otworzy adresu localhost, więc kod zadziała po wdrożeniu."}
          </p>
        </div>
        <p className="small">Dania, ceny i alergeny są przykładowe. To demo widzisz tylko Ty i osoby z tym kodem, a po 24 godzinach znika.</p>
      </footer>
    </div>
  );
}
