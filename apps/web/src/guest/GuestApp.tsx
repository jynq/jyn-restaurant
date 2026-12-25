import { ALLERGENS, allergenNames, CATEGORIES, dishById, isActive, MAX_NOTE, MAX_QTY, MENU, type Dish } from "@jyn-restaurant/shared";
import { useEffect, useState, type CSSProperties } from "react";
import { useStore } from "zustand";
import { DishArt } from "../DishArt";
import { zl } from "../format";
import { Sheet } from "../Sheet";
import { ThemeToggle } from "../theme";
import { OrderStatusView, STATUS_TEXT } from "./OrderStatusView";
import { cartCount, cartItems, cartTotal, createGuestStore, type GuestStore } from "./store";

type Panel = { type: "dish"; id: string } | { type: "cart" } | { type: "allergens" } | null;

export function GuestApp({ restaurant, table }: { restaurant: string; table: number }) {
  const [store] = useState(() => createGuestStore(restaurant, table, new URLSearchParams(location.search).has("podglad")));
  const s = useStore(store);
  const [view, setView] = useState<"menu" | "status">("menu");
  const [panel, setPanel] = useState<Panel>(null);
  const { connect } = s;
  useEffect(() => connect(), [connect]);

  const current = s.orders.find((o) => isActive(o.status)) ?? s.orders[0];
  const count = cartCount(s.cart);
  const closePanel = () => setPanel(null);

  if (s.connection === "gone") {
    return (
      <main className="message">
        <h1>To demo już wygasło</h1>
        <p>Otwórz stronę główną na komputerze i zeskanuj nowy kod.</p>
      </main>
    );
  }

  return (
    <div className="guest">
      <header className="top">
        <h1>Menu</h1>
        <b>Stolik {table}</b>
      </header>
      {s.connection === "connecting" && <p className="offline" role="status">Łączymy się z restauracją…</p>}

      {view === "status" && s.orders.length > 0 ? (
        <OrderStatusView orders={s.orders} onMenu={() => setView("menu")} />
      ) : (
        <>
          <CategoryNav>
            <button type="button" onClick={() => setPanel({ type: "allergens" })}>
              Alergeny{s.avoid.length > 0 && ` (${s.avoid.length})`}
            </button>
          </CategoryNav>
          {current && (
            <button type="button" className="current" onClick={() => setView("status")}>
              <span>Zamówienie nr {current.number}</span>
              <b>{STATUS_TEXT[current.status].title}</b>
            </button>
          )}
          <main>
            {CATEGORIES.map((category) => (
              <section key={category} id={`kat-${category}`}>
                <h2>{category}</h2>
                <ul>
                  {MENU.filter((d) => d.category === category).map((dish) => (
                    <DishRow
                      key={dish.id}
                      dish={dish}
                      qty={s.cart[dish.id] ?? 0}
                      avoided={dish.allergens.some((a) => s.avoid.includes(a))}
                      onOpen={() => setPanel({ type: "dish", id: dish.id })}
                      onAdd={() => s.add(dish.id, 1)}
                    />
                  ))}
                </ul>
              </section>
            ))}
          </main>
          {count > 0 && (
            <button type="button" className="cart-bar" onClick={() => setPanel({ type: "cart" })}>
              <span>Zamówienie ({count})</span>
              <span>{zl(cartTotal(s.cart))}</span>
            </button>
          )}
        </>
      )}

      <ThemeToggle className="link" />

      {panel?.type === "dish" && <DishCard dish={dishById(panel.id)!} avoid={s.avoid} onAdd={(qty) => s.add(panel.id, qty)} onClose={closePanel} />}
      {panel?.type === "allergens" && <AllergenSheet avoid={s.avoid} onToggle={s.toggleAvoid} onClose={closePanel} />}
      {panel?.type === "cart" && (
        <CartSheet
          store={store}
          table={table}
          onClose={() => {
            s.clearError();
            closePanel();
          }}
          onSent={() => {
            closePanel();
            setView("status");
            scrollTo(0, 0);
          }}
        />
      )}
    </div>
  );
}

function CategoryNav({ children }: { children: React.ReactNode }) {
  const [active, setActive] = useState<string>(CATEGORIES[0]);
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.id.slice(4))),
      { rootMargin: "-30% 0px -65% 0px" },
    );
    document.querySelectorAll(".guest section[id^=kat-]").forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);
  return (
    <nav aria-label="Kategorie">
      {CATEGORIES.map((c) => (
        <a key={c} href={`#kat-${c}`} aria-current={c === active ? "true" : undefined}>{c}</a>
      ))}
      {children}
    </nav>
  );
}

interface RowProps {
  dish: Dish;
  qty: number;
  avoided: boolean;
  onOpen: () => void;
  onAdd: () => void;
}

function DishRow({ dish, qty, avoided, onOpen, onAdd }: RowProps) {
  const names = allergenNames(dish);
  return (
    <li className={avoided ? "dish-row avoided" : "dish-row"}>
      <button type="button" className="open" onClick={onOpen} aria-haspopup="dialog">
        <span className="thumb" style={{ "--dish": dish.color } as CSSProperties}><DishArt id={dish.id} /></span>
        <span>
          <span className="line"><b>{dish.name}</b><i /><strong>{dish.price}</strong></span>
          <small>{dish.short}</small>
          <small className={avoided ? "warn" : ""}>{names.length ? `Alergeny: ${names.join(", ")}` : "Bez alergenów z listy"}</small>
        </span>
      </button>
      <button type="button" className={qty ? "add on" : "add"} onClick={onAdd} disabled={qty >= MAX_QTY} aria-label={`Dodaj: ${dish.name}${qty ? `, w koszyku ${qty}` : ""}`}>
        {qty || "+"}
      </button>
    </li>
  );
}

function DishCard({ dish, avoid, onAdd, onClose }: { dish: Dish; avoid: number[]; onAdd: (qty: number) => void; onClose: () => void }) {
  const [qty, setQty] = useState(1);
  return (
    <Sheet labelledBy="dish-name" className="dish-card" onClose={onClose}>
      <div className="picture" style={{ "--dish": dish.color } as CSSProperties}><DishArt id={dish.id} /></div>
      <div className="text">
        <h1 id="dish-name"><span>{dish.name}</span><span>{zl(dish.price)}</span></h1>
        <p className="portion">{dish.portion}</p>
        <p>{dish.description}</p>
        <div className="allergens">
          {dish.allergens.length ? "Alergeny:" : "Bez alergenów z listy"}
          {dish.allergens.map((a) => (
            <span key={a} className={avoid.includes(a) ? "avoid" : ""}>{ALLERGENS[a - 1].toLowerCase()}</span>
          ))}
        </div>
      </div>
      <form method="dialog" className="buy">
        <Stepper name={dish.name} qty={qty} min={1} onChange={(d) => setQty((q) => q + d)} />
        <button className="primary" onClick={() => onAdd(qty)}>Dodaj za {zl(dish.price * qty)}</button>
        <button className="close" aria-label="Zamknij kartę">✕</button>
      </form>
    </Sheet>
  );
}

function Stepper({ name, qty, min = 0, onChange }: { name: string; qty: number; min?: number; onChange: (delta: number) => void }) {
  return (
    <span className="stepper">
      <button type="button" onClick={() => onChange(-1)} disabled={qty <= min} aria-label={`Mniej: ${name}`}>−</button>
      <b aria-live="polite">{qty}</b>
      <button type="button" onClick={() => onChange(1)} disabled={qty >= MAX_QTY} aria-label={`Więcej: ${name}`}>+</button>
    </span>
  );
}

function AllergenSheet({ avoid, onToggle, onClose }: { avoid: number[]; onToggle: (a: number) => void; onClose: () => void }) {
  return (
    <Sheet labelledBy="allergens-title" onClose={onClose}>
      <h1 id="allergens-title">Czego unikasz?</h1>
      <p>Oznaczymy dania z tymi alergenami. Przy silnej alergii powiedz o niej też obsłudze.</p>
      <div className="allergen-grid">
        {ALLERGENS.map((name, i) => (
          <button type="button" key={name} aria-pressed={avoid.includes(i + 1)} onClick={() => onToggle(i + 1)}>{name}</button>
        ))}
      </div>
      <form method="dialog"><button className="primary">Pokaż menu</button></form>
    </Sheet>
  );
}

function CartSheet({ store, table, onClose, onSent }: { store: GuestStore; table: number; onClose: () => void; onSent: () => void }) {
  const s = useStore(store);
  const items = cartItems(s.cart);
  return (
    <Sheet labelledBy="cart-title" onClose={onClose}>
      <h1 id="cart-title">Twoje zamówienie, stolik {table}</h1>
      {items.length === 0 && <p>Koszyk jest pusty.</p>}
      <ul className="cart">
        {items.map((i) => (
          <li key={i.id}>
            <span><b>{i.name}</b><br />{zl(i.price * i.qty)}</span>
            <Stepper name={i.name} qty={i.qty} onChange={(d) => s.add(i.id, d)} />
          </li>
        ))}
      </ul>
      <label htmlFor="note">Uwagi dla kuchni</label>
      <textarea id="note" rows={2} maxLength={MAX_NOTE} placeholder="np. bez cebuli" value={s.note} onChange={(e) => s.setNote(e.target.value)} />
      {s.error && <p className="error" role="alert">{s.error}</p>}
      <button type="button" className="primary" disabled={s.sending || items.length === 0} onClick={async () => (await s.send()) && onSent()}>
        {s.sending ? "Wysyłamy…" : `Zamów za ${zl(cartTotal(s.cart))}`}
      </button>
      <p className="hint">Zapłacisz przy stoliku. Obsługa najpierw przyjmie zamówienie.</p>
      <form method="dialog"><button className="link">Wróć do menu</button></form>
    </Sheet>
  );
}
