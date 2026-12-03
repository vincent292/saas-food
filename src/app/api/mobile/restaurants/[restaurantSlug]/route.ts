import { NextResponse } from "next/server";
import { brasaDemoSlug, brasaProductPhoto, brasaThemes } from "@/lib/utils/brasa-demo";
import { mobileDirectoryService } from "@/lib/services/mobile-directory.service";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(_request: Request, context: { params: Promise<{ restaurantSlug: string }> }) {
  const { restaurantSlug } = await context.params;

  try {
    const data = await mobileDirectoryService.getRestaurant(restaurantSlug);
    if (!data) {
      return NextResponse.json({ error: "restaurant-not-found" }, { status: 404 });
    }

    const pilot = data.restaurant.slug === brasaDemoSlug;
    const appearance = pilot ? {
      name: "La Brasa Circular",
      subtitle: "Pizzería de barrio · Cochabamba",
      sealUrl: "/demo/brasa/sello.webp",
      themes: [
        { id: "horno", label: brasaThemes.horno.label, coverUrl: "/demo/brasa/horno-vertical.webp" },
        { id: "terraza", label: brasaThemes.terraza.label, coverUrl: brasaThemes.terraza.image },
      ],
      productPhotos: Object.fromEntries(data.catalog.products.flatMap((product) => {
        const photo = brasaProductPhoto(product.name);
        return photo ? [[product.id, photo]] : [];
      })),
    } : undefined;
    return NextResponse.json(pilot ? { ...data, restaurant: { ...data.restaurant, appearance } } : data, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("mobile-restaurant:get", { error, restaurantSlug });
    return NextResponse.json({ error: "restaurant-read-failed" }, { status: 500 });
  }
}
