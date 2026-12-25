export const zl = (n: number) => `${n} zł`;
export const clock = (ts: number) => new Date(ts).toLocaleTimeString("pl", { hour: "2-digit", minute: "2-digit" });
export function ago(ts: number, now: number) {
  const m = Math.floor((now - ts) / 60_000);
  return m < 1 ? "teraz" : m < 60 ? `${m} min` : `${Math.floor(m / 60)} godz.`;
}
