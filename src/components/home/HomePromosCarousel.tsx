"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight, Sparkles, Tag } from "lucide-react";
import { useRef } from "react";
import type { PublicPromoBanner } from "@/lib/services/public-directory.service";
import { cn } from "@/lib/utils/cn";
import { formatMoney } from "@/lib/utils/money";

export function HomePromosCarousel({
  promos,
  hasActiveOwnerPromos,
}: {
  promos: PublicPromoBanner[];
  hasActiveOwnerPromos: boolean;
}) {
  const railRef = useRef<HTMLDivElement>(null);

  if (!promos.length) {
    return null;
  }

  function scrollByCard(direction: -1 | 1) {
    const el = railRef.current;
    if (!el) return;
    const distance = Math.max(300, Math.round(el.clientWidth * 0.78));
    el.scrollBy({ left: direction * distance, behavior: "smooth" });
  }

  return (
    <section className="space-y-4" id="promos">
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.1em] text-[#12355B]">
            <Tag className="h-3.5 w-3.5 text-[#5b7600]" />
            {hasActiveOwnerPromos ? "Promos activas hoy" : "Promos y combos del día"}
          </p>
          <h2 className="mt-0.5 text-xl font-extrabold tracking-[-0.025em] text-[#1F1B17] sm:text-2xl">
            Promos del día
          </h2>
        </div>

        {promos.length > 1 ? (
          <div className="hidden items-center gap-2 sm:flex">
            <button
              aria-label="Ver promos anteriores"
              className="grid h-9 w-9 place-items-center rounded-full border border-[#E5DDD5] bg-white text-[#12355B] shadow-xs transition hover:border-[#12355B]/40 hover:bg-[#F8EFE8]"
              onClick={() => scrollByCard(-1)}
              type="button"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              aria-label="Ver más promos"
              className="grid h-9 w-9 place-items-center rounded-full border border-[#E5DDD5] bg-white text-[#12355B] shadow-xs transition hover:border-[#12355B]/40 hover:bg-[#F8EFE8]"
              onClick={() => scrollByCard(1)}
              type="button"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        ) : null}
      </div>

      <div
        className="public-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0"
        ref={railRef}
      >
        {promos.map((promo, index) => {
          const isOwnerPromo = promo.source === "owner_promotion" || promo.source === "owner_announcement";
          return (
            <Link
              className={cn(
                "group relative flex w-[84vw] max-w-[390px] shrink-0 snap-start flex-col overflow-hidden rounded-[26px] border border-[#EAE1DA] bg-white shadow-[0_8px_28px_-12px_rgba(18,53,91,0.14)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_34px_-12px_rgba(18,53,91,0.22)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#12355B] sm:w-[370px] lg:w-[392px]",
              )}
              href={promo.href}
              key={promo.id}
            >
              <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#F4ECE4]">
                {promo.imageUrl ? (
                  <Image
                    alt={promo.title}
                    className="object-cover transition duration-500 group-hover:scale-[1.04]"
                    fill
                    priority={index < 2}
                    sizes="(max-width: 640px) 84vw, 392px"
                    src={promo.imageUrl}
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-[#12355B]">
                    <Image
                      alt="Promoción destacada"
                      className="h-24 w-24 rounded-2xl object-contain"
                      height={96}
                      src="/images/feed/cat-promos.webp"
                      width={96}
                    />
                  </div>
                )}

                {/* Crisp floating badge — bright photography untouched */}
                <span
                  className={cn(
                    "absolute left-3.5 top-3.5 inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold tracking-tight shadow-sm",
                    isOwnerPromo
                      ? "bg-[#C7F000] text-[#171E00]"
                      : "bg-white/95 text-[#12355B] backdrop-blur-xs",
                  )}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {promo.badge}
                </span>

                {/* Merchant pill bottom-left */}
                <span className="absolute bottom-3 left-3.5 inline-flex max-w-[82%] items-center gap-2 rounded-full bg-white/95 px-2.5 py-1 text-xs font-bold text-[#1F1B17] shadow-sm backdrop-blur-xs">
                  {promo.restaurantLogoUrl ? (
                    <Image
                      alt={promo.restaurantName}
                      className="h-5 w-5 shrink-0 rounded-full object-cover"
                      height={20}
                      src={promo.restaurantLogoUrl}
                      width={20}
                    />
                  ) : null}
                  <span className="truncate">{promo.restaurantName}</span>
                </span>
              </div>

              <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                <div className="min-w-0">
                  <h3 className="line-clamp-1 text-base font-extrabold tracking-[-0.015em] text-[#1F1B17]">
                    {promo.title}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#5C564F]">
                    {promo.subtitle}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-[#F2EAE3] pt-3">
                  <div className="flex items-baseline gap-2">
                    {typeof promo.price === "number" && promo.price > 0 ? (
                      <>
                        <span className="text-lg font-extrabold tabular-nums text-[#12355B]">
                          {formatMoney(promo.price)}
                        </span>
                        {promo.compareAtPrice && promo.compareAtPrice > promo.price ? (
                          <span className="text-xs font-semibold tabular-nums text-[#8B837B] line-through">
                            {formatMoney(promo.compareAtPrice)}
                          </span>
                        ) : null}
                      </>
                    ) : (
                      <span className="text-xs font-bold text-[#12355B]">Ver oferta en el menú</span>
                    )}
                  </div>

                  <span className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#12355B] px-3.5 text-xs font-bold text-white transition group-hover:bg-[#0D2744]">
                    {isOwnerPromo ? "Ver promo" : "Pedir"}
                    <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                  </span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
