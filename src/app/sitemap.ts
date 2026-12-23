import type { MetadataRoute } from "next";
import { restaurantService } from "@/lib/services/restaurant.service";
import { absoluteUrl } from "@/lib/seo/site-url";
import { publicRestaurantPath } from "@/lib/utils/public-routes";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const restaurants = await restaurantService.listPublicDirectoryRestaurants();

  return [
    {
      url: absoluteUrl("/"),
      changeFrequency: "hourly",
      priority: 1,
    },
    {
      url: absoluteUrl("/privacidad"),
      changeFrequency: "monthly",
      priority: 0.4,
    },
    {
      url: absoluteUrl("/terminos"),
      changeFrequency: "monthly",
      priority: 0.4,
    },
    {
      url: absoluteUrl("/eliminar-cuenta"),
      changeFrequency: "monthly",
      priority: 0.4,
    },
    {
      url: absoluteUrl("/soporte"),
      changeFrequency: "monthly",
      priority: 0.4,
    },
    {
      url: absoluteUrl("/informacion-legal"),
      changeFrequency: "monthly",
      priority: 0.3,
    },
    ...restaurants.map((restaurant) => ({
      url: absoluteUrl(publicRestaurantPath(restaurant.slug)),
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
  ];
}
