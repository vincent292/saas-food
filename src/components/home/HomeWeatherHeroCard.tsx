"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CloudRain, MapPin, Snowflake, Sparkles, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { useHomeLocation } from "@/components/home/HomeNearbyDirectory";
import type { FeedWeatherContext } from "@/lib/services/weather-recommendations.service";
import { cn } from "@/lib/utils/cn";
import { formatDistance } from "@/lib/utils/geo-distance";
import { publicRestaurantPath } from "@/lib/utils/public-routes";

function WeatherIcon({ condition }: { condition: FeedWeatherContext["weatherCondition"] }) {
  if (condition === "rainy") return <CloudRain className="h-3.5 w-3.5 shrink-0 text-[#C7F000]" />;
  if (condition === "cold") return <Snowflake className="h-3.5 w-3.5 shrink-0 text-[#C7F000]" />;
  if (condition === "hot") return <Sun className="h-3.5 w-3.5 shrink-0 text-[#C7F000]" />;
  return <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#C7F000]" />;
}

export function HomeWeatherHeroCard({ initialContext }: { initialContext: FeedWeatherContext }) {
  const { closestRestaurant, userLocation } = useHomeLocation();
  const [gpsContext, setGpsContext] = useState<FeedWeatherContext | null>(null);
  const context = gpsContext && gpsContext.city === initialContext.city ? gpsContext : initialContext;

  useEffect(() => {
    if (!userLocation) return;

    let cancelled = false;
    const params = new URLSearchParams({
      lat: userLocation.latitude.toFixed(4),
      lon: userLocation.longitude.toFixed(4),
      city: initialContext.city,
    });

    fetch(`/api/public/feed-context?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((next: FeedWeatherContext | null) => {
        if (!cancelled && next && next.headline) {
          setGpsContext(next);
        }
      })
      .catch(() => {
        // Keep SSR weather context seamlessly
      });

    return () => {
      cancelled = true;
    };
  }, [initialContext.city, userLocation]);

  const cardSurfaceTone =
    context.accentTint === "rainy"
      ? "bg-[#EBF4FF] text-[#0E2845]"
      : context.accentTint === "sunny"
        ? "bg-[#FFF3E6] text-[#2D1A06]"
        : "bg-[#F8EFE8] text-[#1F1B17]";

  const pillSurfaceTone =
    context.accentTint === "rainy"
      ? "bg-[#12355B] text-white"
      : context.accentTint === "sunny"
        ? "bg-[#12355B] text-white"
        : "bg-[#12355B] text-white";

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-[26px] p-4 shadow-[0_18px_40px_-16px_rgba(0,0,0,0.35)] sm:p-5",
        cardSurfaceTone,
      )}
    >
      <div className="flex items-center gap-4">
        <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-[20px] shadow-xs sm:h-28 sm:w-28">
          <Image
            alt={context.illustrationAlt}
            className="onboarding-float object-cover"
            fill
            priority
            sizes="112px"
            src={context.illustrationSrc}
          />
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <span
            className={cn(
              "inline-flex max-w-full items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold tracking-tight",
              pillSurfaceTone,
            )}
          >
            <WeatherIcon condition={context.weatherCondition} />
            <span className="truncate">{context.badgeText}</span>
          </span>

          <p className="text-base font-extrabold leading-snug tracking-[-0.02em] sm:text-lg">
            {context.headline}
          </p>
          <p className="line-clamp-2 text-xs leading-relaxed opacity-80">
            {context.subtitle}
          </p>
        </div>
      </div>

      <div className="mt-3.5 flex flex-wrap items-center gap-2">
        {context.quickTags.map((tag) => (
          <Link
            className="inline-flex min-h-8 items-center rounded-full bg-white/90 px-3 text-xs font-bold text-[#12355B] shadow-2xs ring-1 ring-[#12355B]/10 transition hover:bg-[#12355B] hover:text-white"
            href={tag.href}
            key={tag.id}
          >
            {tag.label}
          </Link>
        ))}
      </div>

      {closestRestaurant && typeof closestRestaurant.distanceKm === "number" ? (
        <Link
          className="mt-3.5 flex items-center justify-between gap-2 rounded-2xl bg-white/85 px-3 py-2 text-xs font-bold text-[#12355B] ring-1 ring-[#12355B]/10 transition hover:bg-white"
          href={publicRestaurantPath(closestRestaurant.restaurant.slug)}
        >
          <span className="flex min-w-0 items-center gap-2">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#C7F000] text-[#12355B]">
              <MapPin className="h-3.5 w-3.5" />
            </span>
            <span className="truncate">
              Más cerca: <strong>{closestRestaurant.restaurant.name}</strong> · {formatDistance(closestRestaurant.distanceKm)}
            </span>
          </span>
          <ArrowRight className="h-3.5 w-3.5 shrink-0" />
        </Link>
      ) : null}
    </div>
  );
}
