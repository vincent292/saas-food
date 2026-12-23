export type BurgerSizeKey = "M" | "G";
export type BurgerModeKey = "solo" | "papas" | "combo";

export type BurgerSizePricing = {
  size: BurgerSizeKey;
  grams: string;
  solo: number;
  papas: number;
  combo: number;
};

export type BarsBurgerItem = {
  id: string;
  name: string;
  description: string;
  imageSrc?: string;
  badge?: string;
  featured?: boolean;
  sizes: BurgerSizePricing[];
};

export type BarsSimpleItem = {
  id: string;
  category: "fries" | "bebidas" | "postres";
  name: string;
  description?: string;
  price: number;
  altPrice?: { label: string; price: number };
  imageSrc?: string;
  badge?: string;
};

export type BarsExtraItem = {
  id: string;
  name: string;
  detail?: string;
  price: number;
};

export type BarsPromoItem = {
  id: string;
  title: string;
  subtitle: string;
  price: number;
  compareAtPrice?: number;
  badge: string;
  imageSrc?: string;
  targetBurgerId?: string;
};

export type BarsAnnouncementItem = {
  id: string;
  type: "announcement" | "closure";
  title: string;
  body: string;
  imageUrl?: string;
  scheduleLabel?: string;
};

export const BARS_DEMO_PROMOS: BarsPromoItem[] = [
  {
    id: "promo-duo-cheese",
    title: "2× CHEESE N'BACON EN COMBO",
    subtitle: "Dos Cheese N'Bacon M (130 gr.) con papas fritas y 2 gaseosas 500 ml.",
    price: 69,
    compareAtPrice: 78,
    badge: "-12% HOY",
    imageSrc: "/demo/bars/cheese-bacon-macro.webp",
    targetBurgerId: "cheese-nbacon",
  },
  {
    id: "promo-heart-fries",
    title: "COMBO HEART ATTACK + WILD STYLE",
    subtitle: "Heart Attack G (200 gr.) + Wild Style Fries para compartir.",
    price: 59,
    compareAtPrice: 64,
    badge: "PROMO ACTIVA",
    imageSrc: "/demo/bars/heart-attack-spotlight.webp",
    targetBurgerId: "heart-attack",
  },
];

export const BARS_DEMO_ANNOUNCEMENTS: Record<"announcement" | "closure", BarsAnnouncementItem> = {
  announcement: {
    id: "demo-ann-promo",
    type: "announcement",
    title: "Jueves de Combo BARS: 2× Cheese N'Bacon a Bs 69",
    body: "Válido hoy para pedidos en mesa QR, recojo y delivery hasta agotar stock.",
    imageUrl: "/demo/bars/cheese-bacon-macro.webp",
    scheduleLabel: "Activo hasta las 23:00",
  },
  closure: {
    id: "demo-ann-closure",
    type: "closure",
    title: "Cerrado temporalmente",
    body: "Estamos preparando la parrilla para el turno noche. Volvemos a recibir pedidos muy pronto.",
    imageUrl: "/demo/bars/bars-portada.webp",
    scheduleLabel: "Reapertura hoy · 18:30",
  },
};

export const BARS_BURGERS: BarsBurgerItem[] = [
  {
    id: "heart-attack",
    name: "HEART ATTACK",
    description:
      "Medallón de carne 200 gr., queso cheddar, jamón, tocino crocante, salsa BBQ BARS y papas fritas al hilo en pan tostado.",
    imageSrc: "/demo/bars/heart-attack-spotlight.webp",
    badge: "Best Seller",
    featured: true,
    sizes: [{ size: "G", grams: "200 gr.", solo: 36, papas: 45, combo: 53 }],
  },
  {
    id: "cheese-nbacon",
    name: "CHEESE N'BACON",
    description:
      "Medallón de carne, doble queso cheddar fundido, doble tocino ahumado y salsa especial BARS en pan tostado.",
    imageSrc: "/demo/bars/cheese-bacon-macro.webp",
    badge: "Favorita",
    featured: true,
    sizes: [
      { size: "M", grams: "130 gr.", solo: 26, papas: 33, combo: 39 },
      { size: "G", grams: "200 gr.", solo: 37, papas: 46, combo: 53 },
    ],
  },
  {
    id: "bars-king",
    name: "BARS KING",
    description:
      "Medallón de carne 200 gr., doble cheddar fresco y derretido, ketchup, mostaza, mayonesa de ajo BARS, cebolla y pepinillos.",
    imageSrc: "/demo/bars/hero-burger.webp",
    badge: "De la casa",
    featured: true,
    sizes: [{ size: "G", grams: "200 gr.", solo: 35, papas: 44, combo: 51 }],
  },
  {
    id: "chicken-sandwich",
    name: "CHICKEN SANDWICH",
    description:
      "Filete de pollo extra crocante, lechuga, tomate, cebolla, pepinillos y salsa de la casa o BBQ en pan tostado.",
    imageSrc: "/demo/bars/chicken-sandwich.webp",
    badge: "Crocante",
    featured: true,
    sizes: [{ size: "G", grams: "200 gr.", solo: 28, papas: 37, combo: 42 }],
  },
  {
    id: "clasica",
    name: "CLÁSICA",
    description:
      "Medallón de carne, lechuga, cebolla, tomate, pepinillos, queso cheddar americano y salsa especial BARS en pan tostado.",
    sizes: [
      { size: "M", grams: "130 gr.", solo: 22, papas: 29, combo: 35 },
      { size: "G", grams: "200 gr.", solo: 33, papas: 42, combo: 49 },
    ],
  },
  {
    id: "napo-grill",
    name: "NAPO GRILL",
    description:
      "Medallón de carne, queso cheddar, jamón, tomate, ketchup americano y mayonesa en pan de hamburguesa tostado.",
    sizes: [
      { size: "M", grams: "130 gr.", solo: 22, papas: 29, combo: 35 },
      { size: "G", grams: "200 gr.", solo: 33, papas: 43, combo: 49 },
    ],
  },
  {
    id: "hawaiian-kick",
    name: "HAWAIIAN KICK",
    description:
      "Medallón de carne, doble queso cheddar, tocino, piña a la parrilla y mayonesa de piña picante en pan tostado.",
    sizes: [{ size: "G", grams: "200 gr.", solo: 34, papas: 43, combo: 50 }],
  },
  {
    id: "btl",
    name: "BTL",
    description:
      "Medallón de carne, doble cheddar, bacon, tomate, lechuga romana y salsa baconnaise (mayonesa a base de aceite de tocino).",
    sizes: [{ size: "G", grams: "200 gr.", solo: 34, papas: 43, combo: 50 }],
  },
  {
    id: "bbq-burger",
    name: "BBQ BURGER",
    description:
      "Medallón de carne, queso cheddar fundido y salsa BBQ de la casa en pan de hamburguesa tostado.",
    sizes: [{ size: "M", grams: "130 gr.", solo: 23, papas: 30, combo: 34 }],
  },
  {
    id: "cheese-burger",
    name: "CHEESE BURGER",
    description:
      "Medallón de carne, doble lámina de queso cheddar y salsa especial BARS en pan de hamburguesa tostado.",
    sizes: [{ size: "M", grams: "130 gr.", solo: 23, papas: 30, combo: 34 }],
  },
];

export const BARS_FRIES: BarsSimpleItem[] = [
  {
    id: "wild-style",
    category: "fries",
    name: "WILD STYLE",
    description: "Cama de papas fritas con salsa especial BARS, salsa de queso y trozos de tocino.",
    price: 28,
    badge: "Top",
  },
  {
    id: "wild-style-carnivora",
    category: "fries",
    name: "WILD STYLE CARNÍVORA",
    description: "Cama de papas fritas con salsa especial BARS, salsa de queso, trozos de tocino y 200 g de carne desmenuzada.",
    price: 39,
    badge: "200g Carne",
  },
  {
    id: "cheese-njam",
    category: "fries",
    name: "CHEESE N'JAM",
    description: "Cama de papas fritas doradas con salsa de queso fundido y trozos de jamón.",
    price: 25,
  },
  {
    id: "porcion-papas",
    category: "fries",
    name: "PORCIÓN DE PAPAS",
    description: "Papas fritas crocantes recién salidas, ideales para compartir.",
    price: 12,
    altPrice: { label: "Grande", price: 20 },
  },
];

export const BARS_BEBIDAS: BarsSimpleItem[] = [
  { id: "gaseosa-jugo", category: "bebidas", name: "GASEOSA O JUGO (500ml)", description: "Bien fría para acompañar tu burger.", price: 10 },
  { id: "cerveza-huari", category: "bebidas", name: "CERVEZA (HUARI)", description: "Helada al instante.", price: 15, badge: "Helada" },
  { id: "agua", category: "bebidas", name: "AGUA", description: "Con o sin gas.", price: 9 },
];

export const BARS_POSTRES: BarsSimpleItem[] = [
  {
    id: "brownie-chips",
    category: "postres",
    name: "BROWNIE CON CHIPS",
    description: "Brownie tibio de chocolate intenso con salsa de chocolate y chips.",
    price: 19,
    imageSrc: "/demo/bars/brownie-tower.webp",
  },
  {
    id: "apple-pie",
    category: "postres",
    name: "APPLE PIE",
    description: "Crujiente por fuera, relleno tibio de manzana especiada.",
    price: 19,
    imageSrc: "/demo/bars/apple-pie-cutout.webp",
  },
];

export const BARS_EXTRAS: BarsExtraItem[] = [
  { id: "extra-carne-m", name: "CARNE (M)", detail: "Medallón extra 130 gr.", price: 9 },
  { id: "extra-carne-g", name: "CARNE (G)", detail: "Medallón extra 200 gr.", price: 13 },
  { id: "extra-tocino", name: "TOCINO", detail: "Tiras de tocino crocante", price: 7 },
  { id: "extra-cheddar", name: "TOPPING: CHEDDAR", detail: "Extra queso cheddar", price: 5 },
  { id: "extra-papa-hilo", name: "TOPPING: PAPA AL HILO", detail: "Extra crocancia", price: 5 },
  { id: "extra-pina", name: "TOPPING: PIÑA", detail: "Piña a la parrilla", price: 5 },
  { id: "extra-jamon", name: "TOPPING: JAMÓN", detail: "Lonjas de jamón", price: 5 },
  { id: "extra-pepinillos", name: "TOPPING: PEPINILLOS", detail: "Pepinillos agridulces", price: 5 },
];
