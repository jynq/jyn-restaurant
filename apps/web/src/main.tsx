import "@fontsource/barlow/latin-ext-400.css";
import "@fontsource/barlow/latin-400.css";
import "@fontsource/barlow/latin-ext-600.css";
import "@fontsource/barlow/latin-600.css";
import "@fontsource/barlow-condensed/latin-ext-700.css";
import "@fontsource/barlow-condensed/latin-700.css";
import { isRestaurantId, isTable, MAIN_RESTAURANT } from "@jyn-restaurant/shared";
import { lazy, StrictMode, Suspense, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { GuestApp } from "./guest/GuestApp";
import { useI18n } from "./i18n";
import { reloadOnStaleChunks } from "./reload";
import "./styles.css";

const KitchenApp = lazy(() => import("./kitchen/KitchenApp"));
const DemoPage = lazy(() => import("./demo/DemoPage"));

function Page() {
  const { text } = useI18n();
  const params = new URLSearchParams(location.search);
  const restaurant = params.get("lokal") ?? MAIN_RESTAURANT;
  const path = location.pathname.replace(/\/+$/, "") || "/";

  if (path === "/") return <DemoPage />;
  if (path === "/kuchnia" && isRestaurantId(restaurant)) return <KitchenApp restaurant={restaurant} />;
  if (path === "/menu") {
    const table = Number(params.get("stolik"));
    if (isRestaurantId(restaurant) && isTable(table)) return <GuestApp restaurant={restaurant} table={table} />;
    return <Message title={text.unknownTable}>{text.scanAgain}</Message>;
  }
  return (
    <Message title={text.pageNotFound}>
      <a href="/">{text.goToDemo}</a>
    </Message>
  );
}

function Message({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="message">
      <h1>{title}</h1>
      <p>{children}</p>
    </main>
  );
}

if (window.self !== window.top) document.documentElement.classList.add("framed");
reloadOnStaleChunks();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Suspense>
      <Page />
    </Suspense>
  </StrictMode>,
);
