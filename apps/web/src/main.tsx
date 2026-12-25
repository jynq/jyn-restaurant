import "@fontsource/barlow/latin-ext-400.css";
import "@fontsource/barlow/latin-400.css";
import "@fontsource/barlow/latin-ext-600.css";
import "@fontsource/barlow/latin-600.css";
import "@fontsource/barlow-condensed/latin-ext-700.css";
import "@fontsource/barlow-condensed/latin-700.css";
import { isRestaurantId, isTable, MAIN_RESTAURANT } from "@jyn-restaurant/shared";
import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { GuestApp } from "./guest/GuestApp";
import "./styles.css";

const KitchenApp = lazy(() => import("./kitchen/KitchenApp"));
const DemoPage = lazy(() => import("./demo/DemoPage"));

/** Trzy adresy wybierane raz przy wejściu, więc router nie jest potrzebny. */
function Page() {
  const params = new URLSearchParams(location.search);
  const restaurant = params.get("lokal") ?? MAIN_RESTAURANT;
  const path = location.pathname.replace(/\/+$/, "") || "/";

  if (path === "/") return <DemoPage />;
  if (path === "/kuchnia" && isRestaurantId(restaurant)) return <KitchenApp restaurant={restaurant} />;
  if (path === "/menu") {
    const table = Number(params.get("stolik"));
    if (isRestaurantId(restaurant) && isTable(table)) return <GuestApp restaurant={restaurant} table={table} />;
    return <Message title="Nie wiemy, przy którym stoliku siedzisz">Zeskanuj jeszcze raz kod QR ze stolika.</Message>;
  }
  return (
    <Message title="Nie ma takiej strony">
      <a href="/">Przejdź do demo</a>
    </Message>
  );
}

function Message({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="message">
      <h1>{title}</h1>
      <p>{children}</p>
    </main>
  );
}

// W ramkach demo paski przewijania psułyby wygląd telefonu i tabletu.
if (window.self !== window.top) document.documentElement.classList.add("framed");

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Suspense>
      <Page />
    </Suspense>
  </StrictMode>,
);
