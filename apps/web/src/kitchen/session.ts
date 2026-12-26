const storageKey = (restaurant: string) => `kuchnia:${restaurant}`;
export const loadToken = (restaurant: string) => localStorage.getItem(storageKey(restaurant));
export const saveToken = (restaurant: string, token: string) => localStorage.setItem(storageKey(restaurant), token);
export const clearToken = (restaurant: string) => localStorage.removeItem(storageKey(restaurant));
