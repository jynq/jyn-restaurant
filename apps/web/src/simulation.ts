const storageKey = (restaurant: string) => `symulacja:${restaurant}`;
export const setSimulatedOnSite = (restaurant: string, onSite: boolean) => localStorage.setItem(storageKey(restaurant), onSite ? "1" : "0");
export const simulatedOnSite = (restaurant: string) => localStorage.getItem(storageKey(restaurant)) !== "0";
