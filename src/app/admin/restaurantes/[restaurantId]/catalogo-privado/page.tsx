import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { authService } from "@/lib/services/auth.service";
import { categoryService } from "@/lib/services/category.service";
import { productService } from "@/lib/services/product.service";
import { restaurantService } from "@/lib/services/restaurant.service";
import { formatMoney } from "@/lib/utils/money";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Catálogo privado", robots: { index: false, follow: false } };

export default async function PrivateCatalogPage({ params }: { params: Promise<{ restaurantId: string }> }) {
  const profile = await authService.getCurrentProfile();
  if (profile?.globalRole !== "superadmin" || profile.mustChangePassword) {
    notFound();
  }

  const { restaurantId } = await params;
  const restaurant = await restaurantService.getById(restaurantId);
  if (!restaurant || restaurant.deletedAt) {
    notFound();
  }

  const [categories, products] = await Promise.all([
    categoryService.listByRestaurant(restaurant.id),
    productService.listAvailableByRestaurant(restaurant.id),
  ]);
  const categoryNames = new Map(categories.map((category) => [category.id, category.name]));

  return (
    <div className="space-y-6">
      <SectionTitle
        title={restaurant.name}
        description="Consulta privada del catálogo para Superadmin."
        action={<Link className={buttonClasses("secondary")} href={`/admin/restaurantes/${restaurant.id}`}>Volver a la ficha</Link>}
      />
      <Badge>{restaurant.isPublic ? "Publicación habilitada" : "Restaurante privado"}</Badge>
      {products.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {products.map((product) => (
            <Card key={product.id} className="space-y-2">
              {product.categoryId && categoryNames.has(product.categoryId) ? (
                <p className="text-sm text-[var(--color-secondary-text)]">{categoryNames.get(product.categoryId)}</p>
              ) : null}
              <h2 className="text-lg font-bold">{product.name}</h2>
              {product.description ? <p className="text-sm text-[var(--color-secondary-text)]">{product.description}</p> : null}
              <p className="font-semibold">{formatMoney(product.price)}</p>
            </Card>
          ))}
        </div>
      ) : <Card>El catálogo no tiene productos disponibles.</Card>}
    </div>
  );
}
