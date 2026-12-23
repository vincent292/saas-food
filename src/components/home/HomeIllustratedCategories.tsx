import Image from "next/image";
import Link from "next/link";
import type { PublicBusinessTypeCard } from "@/lib/services/public-directory.service";
import { cn } from "@/lib/utils/cn";

type IllustratedCategoryItem = {
  value: string;
  label: string;
  imageSrc: string;
  hrefOverride?: string;
};

const ILLUSTRATED_FOOD_CATEGORIES: IllustratedCategoryItem[] = [
  { value: "promos", label: "Promos", imageSrc: "/images/feed/cat-promos.webp" },
  { value: "pizzas", label: "Pizzas", imageSrc: "/images/feed/cat-pizzas.webp" },
  { value: "pollo_frito", label: "Pollo y Alitas", imageSrc: "/images/feed/cat-pollo.webp" },
  { value: "hamburguesas", label: "Hamburguesas", imageSrc: "/images/feed/cat-hamburguesas.webp" },
  { value: "comida_casera", label: "Almuerzos", imageSrc: "/images/feed/cat-almuerzos.webp" },
  { value: "cafeteria", label: "Café y Postres", imageSrc: "/images/feed/cat-cafe.webp" },
  { value: "bebidas", label: "Bebidas", imageSrc: "/images/feed/cat-bebidas.webp" },
];

export function HomeIllustratedCategories({
  activeCategory,
  activeBusinessType,
  businessTypes,
  q,
  ubicacion,
}: {
  activeCategory: string;
  activeBusinessType: string;
  businessTypes: PublicBusinessTypeCard[];
  q: string;
  ubicacion: string;
}) {
  const activeExtraBusinessTypes = businessTypes.filter((item) => item.value !== "food" && item.count > 0);
  const clearHref = ubicacion ? `/?ubicacion=${encodeURIComponent(ubicacion)}#explorar` : "/#explorar";

  return (
    <section className="space-y-4" id="explorar">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.1em] text-[#6B645C]">Categorías</p>
          <h2 className="mt-0.5 text-xl font-extrabold tracking-[-0.025em] text-[#1F1B17] sm:text-2xl">
            ¿Qué te provoca hoy?
          </h2>
        </div>

        {activeCategory || activeBusinessType || q ? (
          <Link
            className="shrink-0 rounded-full bg-[#12355B] px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-[#0D2744]"
            href={clearHref}
          >
            Ver todo
          </Link>
        ) : null}
      </div>

      <div className="public-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0 lg:grid-cols-7">
        {ILLUSTRATED_FOOD_CATEGORIES.map((item) => {
          const isActive = activeCategory === item.value;
          const params = new URLSearchParams();
          if (q) params.set("q", q);
          if (ubicacion) params.set("ubicacion", ubicacion);
          if (!isActive) {
            params.set("categoria", item.value);
          }
          const href = params.toString() ? `/?${params.toString()}#restaurantes` : "/#restaurantes";

          return (
            <Link
              className={cn(
                "group relative flex w-[104px] shrink-0 snap-start flex-col items-center gap-2 rounded-[22px] p-2.5 text-center transition duration-150 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#12355B] sm:w-auto",
                isActive
                  ? "bg-[#12355B] text-white shadow-[0_10px_24px_-10px_rgba(18,53,91,0.45)] ring-2 ring-[#C7F000]"
                  : "bg-[#F8EFE8]/90 text-[#1F1B17] shadow-[0_4px_14px_-8px_rgba(31,27,23,0.16)] hover:bg-[#F3E6DC]",
              )}
              href={href}
              key={item.value}
            >
              <div
                className={cn(
                  "relative h-16 w-16 overflow-hidden rounded-[18px] bg-[#FAF4EE] shadow-2xs transition duration-200 group-hover:scale-105 sm:h-[72px] sm:w-[72px]",
                  isActive && "ring-2 ring-white/25",
                )}
              >
                <Image
                  alt={item.label}
                  className="object-cover"
                  fill
                  sizes="72px"
                  src={item.imageSrc}
                />
              </div>
              <span className="line-clamp-1 text-xs font-extrabold tracking-tight">{item.label}</span>
            </Link>
          );
        })}
      </div>

      {/* Only show other business types when real active stores exist in those rubros */}
      {activeExtraBusinessTypes.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-xs font-bold text-[#6B645C]">Otros rubros activos:</span>
          {activeExtraBusinessTypes.map((rubro) => {
            const isActive = activeBusinessType === rubro.value;
            const params = new URLSearchParams();
            if (ubicacion) params.set("ubicacion", ubicacion);
            if (!isActive) params.set("rubro", rubro.value);
            return (
              <Link
                className={cn(
                  "inline-flex min-h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition",
                  isActive
                    ? "bg-[#12355B] text-white"
                    : "bg-white text-[#1F1B17] ring-1 ring-[#E4DBD2] hover:bg-[#F8EFE8]",
                )}
                href={params.toString() ? `/?${params.toString()}#restaurantes` : "/#restaurantes"}
                key={rubro.value}
              >
                <span>{rubro.label}</span>
                <span className={cn("tabular-nums", isActive ? "text-[#C7F000]" : "text-[#6B645C]")}>
                  {rubro.count}
                </span>
              </Link>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}
