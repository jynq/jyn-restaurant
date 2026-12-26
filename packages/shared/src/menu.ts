import { DEFAULT_LANGUAGE, type Language } from "./language";

export const ALLERGENS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14] as const;
export const CATEGORIES = ["soups", "mains", "desserts", "drinks"] as const;
export type Category = (typeof CATEGORIES)[number];

export interface DishText {
  name: string;
  short: string;
  portion: string;
  description: string;
}

export interface Dish {
  id: string;
  category: Category;
  price: number;
  allergens: number[];
  color: string;
  text: Record<Language, DishText>;
}

export const MENU: Dish[] = [
  {
    id: "zurek",
    category: "soups",
    price: 22,
    allergens: [1, 3, 7, 9],
    color: "#f3c64b",
    text: {
      pl: {
        name: "Żurek",
        short: "Na zakwasie, z białą kiełbasą i jajkiem",
        portion: "400 ml",
        description: "Na własnym zakwasie żytnim, gotowany na wędzonce. W środku biała kiełbasa, jajko na twardo i majeranek. Podajemy z pieczywem.",
      },
      en: {
        name: "Sour rye soup",
        short: "Sourdough rye base, white sausage and egg",
        portion: "400 ml",
        description: "Made with our own rye sourdough and cooked on smoked meat stock. With white sausage, hard-boiled egg and marjoram. Served with bread.",
      },
    },
  },
  {
    id: "pomidorowa",
    category: "soups",
    price: 16,
    allergens: [1, 7, 9],
    color: "#ffb199",
    text: {
      pl: {
        name: "Pomidorowa",
        short: "Z makaronem i śmietaną",
        portion: "400 ml",
        description: "Na bulionie warzywnym z długo duszonych pomidorów. Z makaronem, łyżką śmietany i natką pietruszki.",
      },
      en: {
        name: "Tomato soup",
        short: "With noodles and cream",
        portion: "400 ml",
        description: "Slow-cooked tomatoes on vegetable stock. With noodles, a spoonful of cream and parsley.",
      },
    },
  },
  {
    id: "chlodnik",
    category: "soups",
    price: 19,
    allergens: [3, 7],
    color: "#b9e3c6",
    text: {
      pl: {
        name: "Chłodnik",
        short: "Botwina, kefir, ogórek, koperek",
        portion: "400 ml",
        description: "Zimna zupa z młodej botwiny na kefirze. Z ogórkiem, rzodkiewką, koperkiem i jajkiem.",
      },
      en: {
        name: "Cold beetroot soup",
        short: "Young beetroot, kefir, cucumber, dill",
        portion: "400 ml",
        description: "A cold soup of young beetroot and kefir. With cucumber, radish, dill and egg.",
      },
    },
  },
  {
    id: "pierogi",
    category: "mains",
    price: 28,
    allergens: [1, 3, 7],
    color: "#f8a978",
    text: {
      pl: {
        name: "Pierogi ruskie",
        short: "Osiem sztuk, z podsmażoną cebulą",
        portion: "8 sztuk",
        description: "Ręcznie lepione, z farszem z ziemniaków, twarogu i smażonej cebuli. Polane masłem, z chrupiącą cebulką na wierzchu.",
      },
      en: {
        name: "Potato and cheese pierogi",
        short: "Eight pieces, with fried onion",
        portion: "8 pieces",
        description: "Handmade dumplings filled with potato, curd cheese and fried onion. Topped with butter and crispy onion.",
      },
    },
  },
  {
    id: "schabowy",
    category: "mains",
    price: 39,
    allergens: [1, 3, 7],
    color: "#ffd166",
    text: {
      pl: {
        name: "Schabowy",
        short: "Z ziemniakami i mizerią",
        portion: "ok. 450 g",
        description: "Kotlet ze schabu w panierce, smażony na złoto. Do tego ziemniaki z koperkiem i mizeria na śmietanie.",
      },
      en: {
        name: "Breaded pork cutlet",
        short: "With potatoes and cucumber salad",
        portion: "approx. 450 g",
        description: "Breaded pork loin cutlet, fried until golden. With dill potatoes and cucumber salad in sour cream.",
      },
    },
  },
  {
    id: "placki",
    category: "mains",
    price: 36,
    allergens: [1, 3, 9],
    color: "#9fd3e6",
    text: {
      pl: {
        name: "Placki z gulaszem",
        short: "Ziemniaczane, chrupiące, z wołowiną",
        portion: "3 sztuki, ok. 420 g",
        description: "Placki z tartych ziemniaków, smażone na chrupko. Z gulaszem wołowym duszonym z papryką i cebulą.",
      },
      en: {
        name: "Potato pancakes with goulash",
        short: "Crispy potato pancakes with beef",
        portion: "3 pieces, approx. 420 g",
        description: "Crispy pancakes made from grated potatoes. With beef goulash stewed with peppers and onion.",
      },
    },
  },
  {
    id: "golabki",
    category: "mains",
    price: 32,
    allergens: [7, 9],
    color: "#c5dd8b",
    text: {
      pl: {
        name: "Gołąbki",
        short: "Dwie sztuki w sosie pomidorowym",
        portion: "2 sztuki, ok. 400 g",
        description: "Kapusta z farszem z mięsa wieprzowego i ryżu, długo duszona. Podana w gęstym sosie pomidorowym.",
      },
      en: {
        name: "Stuffed cabbage rolls",
        short: "Two rolls in tomato sauce",
        portion: "2 pieces, approx. 400 g",
        description: "Cabbage stuffed with pork and rice, slowly braised. Served in a thick tomato sauce.",
      },
    },
  },
  {
    id: "sernik",
    category: "desserts",
    price: 18,
    allergens: [1, 3, 7],
    color: "#f7a8c0",
    text: {
      pl: {
        name: "Sernik",
        short: "Pieczony, z wiśniami",
        portion: "150 g",
        description: "Pieczony sernik z twarogu na kruchym spodzie, z wiśniami i sosem wiśniowym.",
      },
      en: {
        name: "Cheesecake",
        short: "Baked, with cherries",
        portion: "150 g",
        description: "Baked curd cheesecake on a shortcrust base, with cherries and cherry sauce.",
      },
    },
  },
  {
    id: "szarlotka",
    category: "desserts",
    price: 17,
    allergens: [1, 3, 7],
    color: "#f2cf8d",
    text: {
      pl: {
        name: "Szarlotka",
        short: "Na ciepło, z lodami",
        portion: "180 g",
        description: "Kruche ciasto z jabłkami i cynamonem. Podane na ciepło, z gałką lodów waniliowych.",
      },
      en: {
        name: "Apple pie",
        short: "Warm, with ice cream",
        portion: "180 g",
        description: "Shortcrust pie with apples and cinnamon. Served warm with a scoop of vanilla ice cream.",
      },
    },
  },
  {
    id: "lemoniada",
    category: "drinks",
    price: 14,
    allergens: [],
    color: "#a5e0d8",
    text: {
      pl: {
        name: "Lemoniada",
        short: "Cytryna, mięta, dużo lodu",
        portion: "400 ml",
        description: "Ze świeżo wyciskanych cytryn, z miętą i dużą ilością lodu. Lekko słodzona.",
      },
      en: {
        name: "Lemonade",
        short: "Lemon, mint, plenty of ice",
        portion: "400 ml",
        description: "Freshly squeezed lemons with mint and plenty of ice. Lightly sweetened.",
      },
    },
  },
  {
    id: "kompot",
    category: "drinks",
    price: 8,
    allergens: [],
    color: "#ffc2b3",
    text: {
      pl: {
        name: "Kompot",
        short: "Z wiśni i jabłek",
        portion: "300 ml",
        description: "Gotowany na miejscu z wiśni i jabłek. Podawany na zimno.",
      },
      en: {
        name: "Fruit kompot",
        short: "Cherry and apple",
        portion: "300 ml",
        description: "A cherry and apple drink cooked on site. Served cold.",
      },
    },
  },
  {
    id: "kawa",
    category: "drinks",
    price: 10,
    allergens: [7],
    color: "#d9c0a8",
    text: {
      pl: {
        name: "Kawa z mlekiem",
        short: "Podwójne espresso",
        portion: "200 ml",
        description: "Podwójne espresso ze spienionym mlekiem.",
      },
      en: {
        name: "Coffee with milk",
        short: "Double espresso",
        portion: "200 ml",
        description: "Double espresso with frothed milk.",
      },
    },
  },
];

const DISHES_BY_ID = new Map(MENU.map((dish) => [dish.id, dish]));
export const dishById = (id: string): Dish | undefined => DISHES_BY_ID.get(id);
export const storedDishName = (dish: Dish) => dish.text[DEFAULT_LANGUAGE].name;
