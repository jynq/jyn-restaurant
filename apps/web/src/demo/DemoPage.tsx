import { useEffect, useMemo, useState } from "react";
import { renderSVG } from "uqr";
import { ApiError, checkRestaurant, createDemo, errorCode, type ClientErrorCode } from "../api";
import { useI18n } from "../i18n";
import { JynLogo } from "../JynLogo";
import { Rights } from "../Rights";
import { loadToken, saveToken } from "../kitchen/session";
import { LanguageToggle } from "../LanguageToggle";
import { setSimulatedOnSite, simulatedOnSite } from "../simulation";
import { ThemeToggle } from "../theme";

const TABLE = 7;
const DEMO_KEY = "demo";

async function openDemo(): Promise<string> {
  const saved = localStorage.getItem(DEMO_KEY);
  if (saved && loadToken(saved)) {
    try {
      await checkRestaurant(saved);
      return saved;
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 404) throw error;
    }
  }
  const { restaurant, token } = await createDemo();
  saveToken(restaurant, token);
  localStorage.setItem(DEMO_KEY, restaurant);
  return restaurant;
}
let opening: Promise<string> | null = null;

export default function DemoPage() {
  const { text } = useI18n();
  const [restaurant, setRestaurant] = useState<string | null>(null);
  const [error, setError] = useState<ClientErrorCode | null>(null);

  const open = () => {
    setError(null);
    opening ??= openDemo().finally(() => (opening = null));
    opening.then(setRestaurant, (reason: unknown) => setError(errorCode(reason)));
  };
  useEffect(open, []);

  if (error) {
    return (
      <main className="message">
        <h1>{text.demo.failed}</h1>
        <p>{text.errors[error]}</p>
        <button type="button" className="primary" onClick={open}>{text.tryAgain}</button>
      </main>
    );
  }
  return restaurant ? <Demo restaurant={restaurant} /> : <main className="message"><p role="status">{text.demo.opening}</p></main>;
}

function Demo({ restaurant }: { restaurant: string }) {
  const { text } = useI18n();
  const [side, setSide] = useState<"guest" | "kitchen">("guest");
  const [onSite, setOnSite] = useState(() => simulatedOnSite(restaurant));
  const menuUrl = `${location.origin}/menu?stolik=${TABLE}&lokal=${restaurant}`;
  const qrCode = useMemo(() => `data:image/svg+xml,${encodeURIComponent(renderSVG(menuUrl, { border: 2 }))}`, [menuUrl]);
  const isLocal = ["localhost", "127.0.0.1"].includes(location.hostname);

  const choose = (value: boolean) => {
    setSimulatedOnSite(restaurant, value);
    setOnSite(value);
  };
  return (
    <div className="demo" data-side={side}>
      <header>
        <JynLogo />
        <h1>{text.demo.title}</h1>
        <p>{text.demo.intro}</p>
        <div className="toggles">
          <LanguageToggle />
          <ThemeToggle />
        </div>
      </header>
      <div className="switch" role="group" aria-label={text.demo.view}>
        <button type="button" aria-pressed={side === "guest"} onClick={() => setSide("guest")}>{text.demo.guestPhone}</button>
        <button type="button" aria-pressed={side === "kitchen"} onClick={() => setSide("kitchen")}>{text.demo.kitchen}</button>
      </div>
      <iframe className="phone" title={text.demo.guestPhone} src={`/menu?stolik=${TABLE}&lokal=${restaurant}&podglad=1`} />
      <iframe className="tablet" title={text.demo.kitchenScreen} src={`/kuchnia?lokal=${restaurant}`} allow="autoplay; screen-wake-lock" />
      <footer>
        <fieldset>
          <legend>{text.demo.phoneLocation}</legend>
          <label><input type="radio" name="site" checked={onSite} onChange={() => choose(true)} /> {text.demo.onSite}</label>
          <label><input type="radio" name="site" checked={!onSite} onChange={() => choose(false)} /> {text.demo.offSite}</label>
          <p>{onSite ? text.demo.onSiteResult : text.demo.offSiteResult}</p>
        </fieldset>
        <div className="qr">
          <img src={qrCode} alt={text.demo.codeAlt(TABLE)} width="132" height="132" />
          <p>
            {text.demo.codeHint}
            {isLocal && ` ${text.demo.localhostHint}`}
          </p>
        </div>
        <p className="small">{text.demo.disclaimer}</p>
        <Rights />
      </footer>
    </div>
  );
}
