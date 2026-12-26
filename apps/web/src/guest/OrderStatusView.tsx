import { dishById, orderTotal, type Order, type OrderStatus } from "@jyn-restaurant/shared";
import { formatTime } from "../format";
import { useI18n } from "../i18n";

const STEPS: OrderStatus[] = ["new", "cooking", "ready", "served"];

export function OrderStatusView({ orders, onMenu }: { orders: Order[]; onMenu: () => void }) {
  const { text } = useI18n();
  return (
    <main className="status">
      <button type="button" className="primary blue" onClick={onMenu}>{text.guest.orderMore}</button>
      {orders.map((order) => <OrderCard key={order.id} order={order} />)}
    </main>
  );
}

function OrderCard({ order }: { order: Order }) {
  const { language, text } = useI18n();
  const status = text.statuses[order.status];
  const currentStep = STEPS.indexOf(order.status);
  const needsTableCheck = order.status === "new" && !order.onSite;
  return (
    <article aria-label={text.orderNumber(order.number)}>
      <div role="status">
        <h2>{status.title}</h2>
        <p>{needsTableCheck ? text.guest.confirmAtTable : status.text}</p>
      </div>
      {currentStep >= 0 && (
        <ol>
          {STEPS.map((step, index) => (
            <li key={step} className={index < currentStep ? "done" : index === currentStep ? "now" : ""} aria-current={index === currentStep ? "step" : undefined}>
              {step === "new" ? text.guest.sent : text.statuses[step].title}
            </li>
          ))}
        </ol>
      )}
      <p className="meta">{text.guest.orderDetails(order.number, order.table, formatTime(order.createdAt, language))}</p>
      <ul>
        {order.items.map((item) => (
          <li key={item.id}>
            <span><b>{item.qty}×</b> {dishById(item.id)?.text[language].name ?? item.name}</span>
            <span>{text.price(item.price * item.qty)}</span>
          </li>
        ))}
      </ul>
      {order.note && <p className="note">{text.quoted(order.note)}</p>}
      <p className="sum"><span>{text.guest.total}</span><span>{text.price(orderTotal(order.items))}</span></p>
    </article>
  );
}
