/** Token kuchni zostaje na urządzeniu, żeby odświeżenie strony nie wylogowało w środku zmiany. */
const key = (restaurant: string) => `kuchnia:${restaurant}`;
export const loadToken = (restaurant: string) => localStorage.getItem(key(restaurant));
export const saveToken = (restaurant: string, token: string) => localStorage.setItem(key(restaurant), token);
export const clearToken = (restaurant: string) => localStorage.removeItem(key(restaurant));
