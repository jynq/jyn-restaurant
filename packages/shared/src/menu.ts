/** Nazwy alergenów w kolejności z załącznika II do rozporządzenia (UE) nr 1169/2011; numer = indeks + 1. */
export const ALLERGENS = [
  "Gluten", "Skorupiaki", "Jaja", "Ryby", "Orzeszki ziemne", "Soja", "Mleko",
  "Orzechy", "Seler", "Gorczyca", "Sezam", "Siarczyny", "Łubin", "Mięczaki",
] as const;

export const CATEGORIES = ["Zupy", "Dania", "Desery", "Napoje"] as const;
export type Category = (typeof CATEGORIES)[number];

export interface Dish {
  id: string;
  name: string;
  category: Category;
  /** Cena w pełnych złotych. */
  price: number;
  /** Numery alergenów (1–14). */
  allergens: number[];
  /** Jedna linijka na liście. */
  short: string;
  portion: string;
  /** Pełny opis na karcie dania. */
  description: string;
  /** Tło obrazka na karcie. */
  color: string;
}

/** Przykładowe menu do demo. Prawdziwy lokal musi podać własne dania i alergeny. */
export const MENU: Dish[] = [
  { id: "zurek", name: "Żurek", category: "Zupy", price: 22, allergens: [1, 3, 7, 9], color: "#f3c64b", short: "Na zakwasie, z białą kiełbasą i jajkiem", portion: "400 ml", description: "Na własnym zakwasie żytnim, gotowany na wędzonce. W środku biała kiełbasa, jajko na twardo i majeranek. Podajemy z pieczywem." },
  { id: "pomidorowa", name: "Pomidorowa", category: "Zupy", price: 16, allergens: [1, 7, 9], color: "#ffb199", short: "Z makaronem i śmietaną", portion: "400 ml", description: "Na bulionie warzywnym z długo duszonych pomidorów. Z makaronem, łyżką śmietany i natką pietruszki." },
  { id: "chlodnik", name: "Chłodnik", category: "Zupy", price: 19, allergens: [3, 7], color: "#b9e3c6", short: "Botwina, kefir, ogórek, koperek", portion: "400 ml", description: "Zimna zupa z młodej botwiny na kefirze. Z ogórkiem, rzodkiewką, koperkiem i jajkiem." },
  { id: "pierogi", name: "Pierogi ruskie", category: "Dania", price: 28, allergens: [1, 3, 7], color: "#f8a978", short: "Osiem sztuk, z podsmażoną cebulą", portion: "8 sztuk", description: "Ręcznie lepione, z farszem z ziemniaków, twarogu i smażonej cebuli. Polane masłem, z chrupiącą cebulką na wierzchu." },
  { id: "schabowy", name: "Schabowy", category: "Dania", price: 39, allergens: [1, 3, 7], color: "#ffd166", short: "Z ziemniakami i mizerią", portion: "ok. 450 g", description: "Kotlet ze schabu w panierce, smażony na złoto. Do tego ziemniaki z koperkiem i mizeria na śmietanie." },
  { id: "placki", name: "Placki z gulaszem", category: "Dania", price: 36, allergens: [1, 3, 9], color: "#9fd3e6", short: "Ziemniaczane, chrupiące, z wołowiną", portion: "3 sztuki, ok. 420 g", description: "Placki z tartych ziemniaków, smażone na chrupko. Z gulaszem wołowym duszonym z papryką i cebulą." },
  { id: "golabki", name: "Gołąbki", category: "Dania", price: 32, allergens: [7, 9], color: "#c5dd8b", short: "Dwie sztuki w sosie pomidorowym", portion: "2 sztuki, ok. 400 g", description: "Kapusta z farszem z mięsa wieprzowego i ryżu, długo duszona. Podana w gęstym sosie pomidorowym." },
  { id: "sernik", name: "Sernik", category: "Desery", price: 18, allergens: [1, 3, 7], color: "#f7a8c0", short: "Pieczony, z wiśniami", portion: "150 g", description: "Pieczony sernik z twarogu na kruchym spodzie, z wiśniami i sosem wiśniowym." },
  { id: "szarlotka", name: "Szarlotka", category: "Desery", price: 17, allergens: [1, 3, 7], color: "#f2cf8d", short: "Na ciepło, z lodami", portion: "180 g", description: "Kruche ciasto z jabłkami i cynamonem. Podane na ciepło, z gałką lodów waniliowych." },
  { id: "lemoniada", name: "Lemoniada", category: "Napoje", price: 14, allergens: [], color: "#a5e0d8", short: "Cytryna, mięta, dużo lodu", portion: "400 ml", description: "Ze świeżo wyciskanych cytryn, z miętą i dużą ilością lodu. Lekko słodzona." },
  { id: "kompot", name: "Kompot", category: "Napoje", price: 8, allergens: [], color: "#ffc2b3", short: "Z wiśni i jabłek", portion: "300 ml", description: "Gotowany na miejscu z wiśni i jabłek. Podawany na zimno." },
  { id: "kawa", name: "Kawa z mlekiem", category: "Napoje", price: 10, allergens: [7], color: "#d9c0a8", short: "Podwójne espresso", portion: "200 ml", description: "Podwójne espresso ze spienionym mlekiem." },
];

const BY_ID = new Map(MENU.map((d) => [d.id, d]));
export const dishById = (id: string): Dish | undefined => BY_ID.get(id);
export const allergenNames = (dish: Dish) => dish.allergens.map((n) => ALLERGENS[n - 1].toLowerCase());
