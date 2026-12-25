import { orderTotal, type Order, type OrderStatus } from "@jyn-restaurant/shared";
import { clock, zl } from "../format";

export const STATUS_TEXT: Record<OrderStatus, { title: string; text: string }> = {
  new: { title: "Czeka na potwierdzenie", text: "Obsługa zaraz przyjmie Twoje zamówienie." },
  cooking: { title: "W kuchni", text: "Zamówienie przyjęte, gotujemy." },
  ready: { title: "Gotowe", text: "Zaraz podamy je do stolika." },
  served: { title: "Podane", text: "Smacznego!" },
  rejected: { title: "Nie przyjęto", text: "Podejdź do obsługi, wyjaśnimy to na miejscu." },
};

const STEPS: { status: OrderStatus; label: string }[] = [
  { status: "new", label: "Wysłane" },
  { status: "cooking", label: "W kuchni" },
  { status: "ready", label: "Gotowe" },
  { status: "served", label: "Podane" },
];

export function OrderStatusView({ orders, onMenu }: { orders: Order[]; onMenu: () => void }) {
  return (
    <main className="status">
      <button type="button" className="primary blue" onClick={onMenu}>Domów coś jeszcze</button>
      {orders.map((o) => <OrderCard key={o.id} order={o} />)}
    </main>
  );
}

function OrderCard({ order }: { order: Order }) {
  const { title, text } = STATUS_TEXT[order.status];
  const step = STEPS.findIndex((s) => s.status === order.status);
  const checkTable = order.status === "new" && !order.onSite;
  return (
    <article aria-label={`Zamówienie nr ${order.number}`}>
      <div role="status">
        <h2>{title}</h2>
        <p>{checkTable ? "Obsługa podejdzie do stolika, żeby potwierdzić zamówienie." : text}</p>
      </div>
      {step >= 0 && (
        <ol>
          {STEPS.map((s, i) => (
            <li key={s.status} className={i < step ? "done" : i === step ? "now" : ""} aria-current={i === step ? "step" : undefined}>{s.label}</li>
          ))}
        </ol>
      )}
      <p className="meta">Nr {order.number}, stolik {order.table}, {clock(order.createdAt)}</p>
      <ul>
        {order.items.map((i) => <li key={i.id}><span><b>{i.qty}×</b> {i.name}</span><span>{zl(i.price * i.qty)}</span></li>)}
      </ul>
      {order.note && <p className="note">„{order.note}”</p>}
      <p className="sum"><span>Razem</span><span>{zl(orderTotal(order.items))}</span></p>
    </article>
  );
}
