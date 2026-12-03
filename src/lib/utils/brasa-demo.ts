import type { Product } from "@/types/product.types";
import type { Restaurant } from "@/types/restaurant.types";

export const brasaDemoSlug = "prueba-1";
export const brasaThemeCookie = "yopido_brasa_style";
const assets = "/demo/brasa";

export const brasaThemes = {
  horno: { label: "Horno", image: `${assets}/horno.webp` },
  terraza: { label: "Terraza", image: `${assets}/terraza.webp` },
} as const;

export type BrasaTheme = keyof typeof brasaThemes;

const productPhotos: Record<string, string> = {
  "Jamón y queso": "jamon",
  Hawaiana: "hawaiana",
  "Jamón y choclitos": "choclitos",
  "Hamburguesa clásica": "hamburguesa",
  "Alitas de pollo": "alitas",
  Cappuccino: "cappuccino",
  Salame: "salame",
  "Jamón y champiñones": "jamon-champinones",
  "Salchicha y choclitos": "salchicha-choclitos",
  "Jamón y tocino": "jamon-tocino",
  "Jamón y salame": "jamon-salame",
  Tocino: "tocino",
  "Tocino y piña": "tocino-pina",
  "Tocino y choclitos": "tocino-choclitos",
  "Tocino y salame": "tocino-salame",
  "Coca-Cola": "cola",
  "Café americano": "americano",
  Sprite: "sprite",
  "Fanta Naranja": "fanta",
  Salchipapa: "salchipapa",
  Latte: "latte",
  "Agua saborizada": "agua",
};

export function presentBrasaRestaurant(restaurant: Restaurant): Restaurant {
  if (restaurant.slug !== brasaDemoSlug) return restaurant;
  return {
    ...restaurant,
    name: "La Brasa Circular",
    description: "Pizzería de barrio en Cochabamba. Pizzas familiares, bocados y café.",
    logoUrl: `${assets}/sello.webp`,
    bannerUrl: brasaThemes.horno.image,
    menuBackgroundImageUrl: "",
  };
}

export function brasaProductPhoto(name: string) {
  const photo = productPhotos[name];
  return photo ? `${assets}/${photo}.webp` : undefined;
}

export function presentBrasaProducts(products: Product[]): Product[] {
  return products.map((product) => ({
    ...product,
    imageUrl: brasaProductPhoto(product.name) ?? `${assets}/sello.webp`,
    imagePositionX: 50,
    imagePositionY: 50,
    imageZoom: 1,
  }));
}
