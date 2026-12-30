import { ALLERGENS, CATEGORIES, dishById, isActive, MAX_NOTE_LENGTH, MAX_QUANTITY, MENU, type Category, type Dish } from "@jyn-restaurant/shared";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { useStore } from "zustand";
import { DishArt } from "../DishArt";
import { useI18n } from "../i18n";
import { JynLogo } from "../JynLogo";
import { LanguageToggle } from "../LanguageToggle";
import { Rights } from "../Rights";
import { Sheet } from "../Sheet";
import { ThemeToggle } from "../theme";
import { OrderStatusView } from "./OrderStatusView";
import { cartCount, cartItems, cartTotal, createGuestStore, type GuestStore } from "./store";

type Panel = { type: "dish"; id: string } | { type: "cart" } | { type: "allergens" } | null;

export function GuestApp({ restaurant, table }: { restaurant: string; table: number }) {
  const { text } = useI18n();
  const [store] = useState(() => createGuestStore(restaurant, table, new URLSearchParams(location.search).has("podglad")));
  const { add, avoid, cart, clearError, connect, connection, orders, toggleAvoid } = useStore(store);
  const [view, setView] = useState<"menu" | "status">("menu");
  const [panel, setPanel] = useState<Panel>(null);
  useEffect(() => connect(), [connect]);

  const currentOrder = orders.find((order) => isActive(order.status)) ?? orders[0];
  const count = cartCount(cart);
  const closePanel = () => setPanel(null);

  if (connection === "gone") {
    return (
      <main className="message">
        <h1>{text.demoExpired}</h1>
        <p>{text.guest.scanNewCode}</p>
      </main>
    );
  }

  return (
    <div className="guest">
      <header className="top">
        <JynLogo />
        <h1>{text.guest.menu}</h1>
        <div className="toggles">
          <LanguageToggle />
          <ThemeToggle />
        </div>
        <b>{text.table(table)}</b>
      </header>
      {connection === "connecting" && <p className="offline" role="status">{text.guest.connecting}</p>}

      {view === "status" && orders.length > 0 ? (
        <OrderStatusView orders={orders} onMenu={() => setView("menu")} />
      ) : (
        <>
          <CategoryNav>
            <button type="button" onClick={() => setPanel({ type: "allergens" })}>
              {text.guest.allergens}{avoid.length > 0 && ` (${avoid.length})`}
            </button>
          </CategoryNav>
          {currentOrder && (
            <button type="button" className="current" onClick={() => setView("status")}>
              <span>{text.orderNumber(currentOrder.number)}</span>
              <b>{text.statuses[currentOrder.status].title}</b>
            </button>
          )}
          <main>
            {CATEGORIES.map((category) => (
              <section key={category} id={category}>
                <h2>{text.categories[category]}</h2>
                <ul>
                  {MENU.filter((dish) => dish.category === category).map((dish) => (
                    <DishRow
                      key={dish.id}
                      dish={dish}
                      quantity={cart[dish.id] ?? 0}
                      avoided={dish.allergens.some((allergen) => avoid.includes(allergen))}
                      onOpen={() => setPanel({ type: "dish", id: dish.id })}
                      onAdd={() => add(dish.id, 1)}
                    />
                  ))}
                </ul>
              </section>
            ))}
          </main>
          {count > 0 && (
            <button type="button" className="cart-bar" onClick={() => setPanel({ type: "cart" })}>
              <span>{text.guest.cart(count)}</span>
              <span>{text.price(cartTotal(cart))}</span>
            </button>
          )}
        </>
      )}
      <footer><Rights /></footer>

      {panel?.type === "dish" && <DishCard dish={dishById(panel.id)!} avoid={avoid} onAdd={(quantity) => add(panel.id, quantity)} onClose={closePanel} />}
      {panel?.type === "allergens" && <AllergenSheet avoid={avoid} onToggle={toggleAvoid} onClose={closePanel} />}
      {panel?.type === "cart" && (
        <CartSheet
          store={store}
          table={table}
          onClose={() => {
            clearError();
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

function CategoryNav({ children }: { children: ReactNode }) {
  const { text } = useI18n();
  const [active, setActive] = useState<Category>(CATEGORIES[0]);
  useEffect(() => {
    const update = () => {
      const atBottom = scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
      const passed = CATEGORIES.filter((category) => document.getElementById(category)!.getBoundingClientRect().top <= innerHeight * 0.35);
      setActive((atBottom ? CATEGORIES : passed).at(-1) ?? CATEGORIES[0]);
    };
    update();
    addEventListener("scroll", update, { passive: true });
    return () => removeEventListener("scroll", update);
  }, []);
  return (
    <nav aria-label={text.guest.categories}>
      {CATEGORIES.map((category) => (
        <a key={category} href={`#${category}`} aria-current={category === active ? "true" : undefined}>{text.categories[category]}</a>
      ))}
      {children}
    </nav>
  );
}

interface DishRowProps {
  dish: Dish;
  quantity: number;
  avoided: boolean;
  onOpen: () => void;
  onAdd: () => void;
}

function DishRow({ dish, quantity, avoided, onOpen, onAdd }: DishRowProps) {
  const { language, text } = useI18n();
  const { name, short } = dish.text[language];
  const allergenNames = dish.allergens.map((allergen) => text.allergens[allergen - 1].toLowerCase());
  return (
    <li className={avoided ? "dish-row avoided" : "dish-row"}>
      <button type="button" className="open" onClick={onOpen} aria-haspopup="dialog">
        <span className="thumb" style={{ "--dish": dish.color } as CSSProperties}><DishArt id={dish.id} /></span>
        <span>
          <span className="line"><b>{name}</b><i /><strong>{dish.price}</strong></span>
          <small>{short}</small>
          <small className={avoided ? "warn" : ""}>{allergenNames.length ? text.guest.allergenList(allergenNames.join(", ")) : text.guest.noAllergens}</small>
        </span>
      </button>
      <button type="button" className={quantity ? "add on" : "add"} onClick={onAdd} disabled={quantity >= MAX_QUANTITY} aria-label={text.guest.addDish(name, quantity)}>
        {quantity || "+"}
      </button>
    </li>
  );
}

function DishCard({ dish, avoid, onAdd, onClose }: { dish: Dish; avoid: number[]; onAdd: (quantity: number) => void; onClose: () => void }) {
  const { language, text } = useI18n();
  const [quantity, setQuantity] = useState(1);
  const { name, portion, description } = dish.text[language];
  return (
    <Sheet labelledBy="dish-name" className="dish-card" onClose={onClose}>
      <div className="picture" style={{ "--dish": dish.color } as CSSProperties}><DishArt id={dish.id} /></div>
      <div className="text">
        <h1 id="dish-name"><span>{name}</span><span>{text.price(dish.price)}</span></h1>
        <p className="portion">{portion}</p>
        <p>{description}</p>
        <div className="allergens">
          {dish.allergens.length ? text.guest.allergenList("") : text.guest.noAllergens}
          {dish.allergens.map((allergen) => (
            <span key={allergen} className={avoid.includes(allergen) ? "avoid" : ""}>{text.allergens[allergen - 1].toLowerCase()}</span>
          ))}
        </div>
      </div>
      <form method="dialog" className="buy">
        <Stepper name={name} quantity={quantity} minimum={1} onChange={(change) => setQuantity((current) => current + change)} />
        <button className="primary" onClick={() => onAdd(quantity)}>{text.guest.addFor(text.price(dish.price * quantity))}</button>
        <button className="close" aria-label={text.guest.closeCard}>✕</button>
      </form>
    </Sheet>
  );
}

function Stepper({ name, quantity, minimum = 0, onChange }: { name: string; quantity: number; minimum?: number; onChange: (change: number) => void }) {
  const { text } = useI18n();
  return (
    <span className="stepper">
      <button type="button" onClick={() => onChange(-1)} disabled={quantity <= minimum} aria-label={text.guest.fewer(name)}>−</button>
      <b aria-live="polite">{quantity}</b>
      <button type="button" onClick={() => onChange(1)} disabled={quantity >= MAX_QUANTITY} aria-label={text.guest.more(name)}>+</button>
    </span>
  );
}

function AllergenSheet({ avoid, onToggle, onClose }: { avoid: number[]; onToggle: (allergen: number) => void; onClose: () => void }) {
  const { text } = useI18n();
  return (
    <Sheet labelledBy="allergens-title" onClose={onClose}>
      <h1 id="allergens-title">{text.guest.avoidTitle}</h1>
      <p>{text.guest.avoidHint}</p>
      <div className="allergen-grid">
        {ALLERGENS.map((allergen) => (
          <button type="button" key={allergen} aria-pressed={avoid.includes(allergen)} onClick={() => onToggle(allergen)}>{text.allergens[allergen - 1]}</button>
        ))}
      </div>
      <form method="dialog"><button className="primary">{text.guest.showMenu}</button></form>
    </Sheet>
  );
}

function CartSheet({ store, table, onClose, onSent }: { store: GuestStore; table: number; onClose: () => void; onSent: () => void }) {
  const { language, text } = useI18n();
  const { add, cart, error, note, send, sending, setNote } = useStore(store);
  const items = cartItems(cart);
  return (
    <Sheet labelledBy="cart-title" onClose={onClose}>
      <h1 id="cart-title">{text.guest.cartTitle(table)}</h1>
      {items.length === 0 && <p>{text.guest.emptyCart}</p>}
      <ul className="cart">
        {items.map((item) => (
          <li key={item.id}>
            <span><b>{item.text[language].name}</b><br />{text.price(item.price * item.qty)}</span>
            <Stepper name={item.text[language].name} quantity={item.qty} onChange={(change) => add(item.id, change)} />
          </li>
        ))}
      </ul>
      <label htmlFor="note">{text.guest.noteLabel}</label>
      <textarea id="note" rows={2} maxLength={MAX_NOTE_LENGTH} placeholder={text.guest.notePlaceholder} value={note} onChange={(event) => setNote(event.target.value)} />
      {error && <p className="error" role="alert">{text.errors[error]}</p>}
      <button type="button" className="primary" disabled={sending || items.length === 0} onClick={async () => (await send()) && onSent()}>
        {sending ? text.guest.sending : text.guest.orderFor(text.price(cartTotal(cart)))}
      </button>
      <p className="hint">{text.guest.paymentHint}</p>
      <form method="dialog"><button className="link">{text.guest.backToMenu}</button></form>
    </Sheet>
  );
}
