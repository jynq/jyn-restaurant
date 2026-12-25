/** Demo: wybór „telefon w Wi-Fi lokalu / poza lokalem” zapisuje strona demo, a czyta podgląd telefonu przy wysyłaniu. */
const key = (restaurant: string) => `symulacja:${restaurant}`;
export const setSimulatedOnSite = (restaurant: string, onSite: boolean) => localStorage.setItem(key(restaurant), onSite ? "1" : "0");
export const simulatedOnSite = (restaurant: string) => localStorage.getItem(key(restaurant)) !== "0";
