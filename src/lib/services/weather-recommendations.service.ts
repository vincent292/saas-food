import type { PublicDishCard, PublicRestaurantCard } from "@/lib/services/public-directory.service";

export type WeatherCondition = "rainy" | "cold" | "hot" | "pleasant";
export type TimeSlot = "breakfast" | "lunch" | "afternoon" | "dinner" | "late_night";

export type FeedMomentTag = {
  id: string;
  label: string;
  href: string;
};

export type FeedWeatherContext = {
  city: string;
  temperatureC: number | null;
  weatherCode: number | null;
  weatherLabel: string;
  weatherCondition: WeatherCondition;
  timeSlot: TimeSlot;
  timeSlotLabel: string;
  isWeekend: boolean;
  isLiveWeather: boolean;
  badgeText: string;
  headline: string;
  subtitle: string;
  illustrationSrc: string;
  illustrationAlt: string;
  accentTint: "rainy" | "sunny" | "warm";
  boostKeywords: string[];
  boostCategories: string[];
  preferLunches: boolean;
  quickTags: FeedMomentTag[];
};

const BOLIVIA_TIMEZONE = "America/La_Paz";

const CITY_COORDINATES: Record<string, { lat: number; lon: number; label: string }> = {
  cochabamba: { lat: -17.3935, lon: -66.157, label: "Cochabamba" },
  "la paz": { lat: -16.4897, lon: -68.1193, label: "La Paz" },
  "santa cruz": { lat: -17.7833, lon: -63.1821, label: "Santa Cruz" },
  sucre: { lat: -19.0196, lon: -65.2619, label: "Sucre" },
  tarija: { lat: -21.5355, lon: -64.7296, label: "Tarija" },
  oruro: { lat: -17.9833, lon: -67.15, label: "Oruro" },
  potosi: { lat: -19.5836, lon: -65.7531, label: "Potosí" },
  trinidad: { lat: -14.8333, lon: -64.9, label: "Trinidad" },
  cobija: { lat: -11.0267, lon: -68.7692, label: "Cobija" },
  "el alto": { lat: -16.5048, lon: -68.1633, label: "El Alto" },
  quillacollo: { lat: -17.3975, lon: -66.2816, label: "Quillacollo" },
};

function normalizeText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function getBoliviaClock(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: BOLIVIA_TIMEZONE,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const weekdayStr = parts.find((part) => part.type === "weekday")?.value ?? "Mon";
  const hourRaw = Number(parts.find((part) => part.type === "hour")?.value ?? "12");
  const minute = Number(parts.find((part) => part.type === "minute")?.value ?? "0");
  const hour = hourRaw === 24 ? 0 : hourRaw;

  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };

  const dayOfWeek = weekdayMap[weekdayStr] ?? 1;
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6 || (dayOfWeek === 5 && hour >= 18);

  let timeSlot: TimeSlot = "lunch";
  let timeSlotLabel = "Mediodía";
  if (hour >= 6 && hour < 11) {
    timeSlot = "breakfast";
    timeSlotLabel = "Mañana";
  } else if (hour >= 11 && hour < 15) {
    timeSlot = "lunch";
    timeSlotLabel = "Mediodía";
  } else if (hour >= 15 && hour < 18) {
    timeSlot = "afternoon";
    timeSlotLabel = "Tarde";
  } else if (hour >= 18 && hour <= 23) {
    timeSlot = "dinner";
    timeSlotLabel = "Noche";
  } else {
    timeSlot = "late_night";
    timeSlotLabel = "Madrugada";
  }

  return {
    dayOfWeek,
    hour,
    minute,
    isWeekend,
    timeSlot,
    timeSlotLabel,
    timeHHMM: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
  };
}

function classifyWeather(code: number | null, tempC: number | null, precipitation: number): {
  condition: WeatherCondition;
  label: string;
} {
  const isRainCode =
    code !== null &&
    ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || (code >= 95 && code <= 99));

  if (isRainCode || precipitation >= 0.4) {
    return { condition: "rainy", label: "Lluvia" };
  }

  if (tempC !== null && tempC < 16) {
    return { condition: "cold", label: "Fresco" };
  }

  if (tempC !== null && tempC >= 25.5) {
    return { condition: "hot", label: code === 0 || code === 1 ? "Soleado" : "Caluroso" };
  }

  if (code === 0 || code === 1) {
    return { condition: "pleasant", label: "Despejado" };
  }

  if (code === 2 || code === 3) {
    return { condition: "pleasant", label: "Nublado" };
  }

  return { condition: "pleasant", label: "Agradable" };
}

function resolveCityCoords(city?: string) {
  const normalized = normalizeText(city || "Cochabamba");
  const entry = CITY_COORDINATES[normalized] ?? CITY_COORDINATES.cochabamba;
  return {
    ...entry,
    label: city?.trim() ? entry.label : "Cochabamba",
  };
}

async function fetchOpenMeteo(lat: number, lon: number): Promise<{
  temperatureC: number;
  weatherCode: number;
  precipitation: number;
} | null> {
  try {
    const endpoint = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&current=temperature_2m,precipitation,weather_code&timezone=${encodeURIComponent(BOLIVIA_TIMEZONE)}`;
    const response = await fetch(endpoint, {
      next: { revalidate: 1200 },
      signal: AbortSignal.timeout(2200),
    });

    if (!response.ok) {
      return null;
    }

    const payload = (await response.json()) as {
      current?: {
        temperature_2m?: number;
        precipitation?: number;
        weather_code?: number;
      };
    };

    const temp = payload.current?.temperature_2m;
    const code = payload.current?.weather_code;
    const precipitation = Number(payload.current?.precipitation ?? 0);

    if (typeof temp !== "number" || !Number.isFinite(temp)) {
      return null;
    }

    return {
      temperatureC: Math.round(temp),
      weatherCode: typeof code === "number" ? code : 0,
      precipitation: Number.isFinite(precipitation) ? precipitation : 0,
    };
  } catch {
    return null;
  }
}

export async function getFeedWeatherContext({
  city,
  latitude,
  longitude,
}: {
  city?: string;
  latitude?: number;
  longitude?: number;
} = {}): Promise<FeedWeatherContext> {
  const cityMeta = resolveCityCoords(city);
  const lat = typeof latitude === "number" && Number.isFinite(latitude) ? latitude : cityMeta.lat;
  const lon = typeof longitude === "number" && Number.isFinite(longitude) ? longitude : cityMeta.lon;

  const clock = getBoliviaClock();
  const live = await fetchOpenMeteo(lat, lon);
  const temperatureC = live ? live.temperatureC : null;
  const weatherCode = live ? live.weatherCode : null;
  const { condition, label } = classifyWeather(weatherCode, temperatureC, live?.precipitation ?? 0);

  const cityName = city?.trim() || cityMeta.label;
  const tempBadge = temperatureC !== null ? `${temperatureC}°C · ${label}` : clock.timeSlotLabel;
  const baseCityParam = city?.trim() ? `&ubicacion=${encodeURIComponent(city.trim())}` : "";

  if (condition === "rainy") {
    return {
      city: cityName,
      temperatureC,
      weatherCode,
      weatherLabel: label,
      weatherCondition: "rainy",
      timeSlot: clock.timeSlot,
      timeSlotLabel: clock.timeSlotLabel,
      isWeekend: clock.isWeekend,
      isLiveWeather: Boolean(live),
      badgeText: `${clock.timeSlotLabel} lluviosa · ${tempBadge}`,
      headline: `Lluvia en ${cityName}: pide algo calentito sin salir`,
      subtitle: "Pizzas recién salidas del horno, alitas, sopas y café directo hasta tu puerta.",
      illustrationSrc: "/images/feed/clay-rainy-comfort.webp",
      illustrationAlt: "Ilustración 3D de lluvia y comida caliente",
      accentTint: "rainy",
      boostKeywords: ["pizza", "sopa", "caldo", "alita", "pollo", "cafe", "hamburg", "combo", "caliente", "chocolate"],
      boostCategories: ["pizzas", "pollo_frito", "cafeteria", "comida_casera", "hamburguesas"],
      preferLunches: clock.timeSlot === "lunch",
      quickTags: [
        { id: "rain-promos", label: "Promos hoy", href: "#promos" },
        { id: "rain-pizzas", label: "Pizzas calientes", href: `/?categoria=pizzas${baseCityParam}#restaurantes` },
        { id: "rain-pollo", label: "Pollo y alitas", href: `/?categoria=pollo_frito${baseCityParam}#restaurantes` },
        { id: "rain-cafe", label: "Café y algo dulce", href: `/?categoria=cafeteria${baseCityParam}#restaurantes` },
      ],
    };
  }

  if (condition === "cold") {
    return {
      city: cityName,
      temperatureC,
      weatherCode,
      weatherLabel: label,
      weatherCondition: "cold",
      timeSlot: clock.timeSlot,
      timeSlotLabel: clock.timeSlotLabel,
      isWeekend: clock.isWeekend,
      isLiveWeather: Boolean(live),
      badgeText: `${clock.timeSlotLabel} fresca · ${tempBadge}`,
      headline: `Hace frío en ${cityName}: antojos bien calientes`,
      subtitle: "Ideal para compartir pizzas familiares, pollo crocante, hamburguesas y bebidas calientes.",
      illustrationSrc: "/images/feed/clay-rainy-comfort.webp",
      illustrationAlt: "Ilustración 3D de comida caliente para clima frío",
      accentTint: "rainy",
      boostKeywords: ["pizza", "pollo", "alita", "sopa", "cafe", "hamburg", "combo", "familiar", "parrilla"],
      boostCategories: ["pizzas", "pollo_frito", "hamburguesas", "cafeteria", "comida_casera"],
      preferLunches: clock.timeSlot === "lunch",
      quickTags: [
        { id: "cold-promos", label: "Promos del día", href: "#promos" },
        { id: "cold-pizzas", label: "Pizzas", href: `/?categoria=pizzas${baseCityParam}#restaurantes` },
        { id: "cold-pollo", label: "Pollo y broaster", href: `/?categoria=pollo_frito${baseCityParam}#restaurantes` },
        { id: "cold-burgers", label: "Hamburguesas", href: `/?categoria=hamburguesas${baseCityParam}#restaurantes` },
      ],
    };
  }

  if (condition === "hot") {
    return {
      city: cityName,
      temperatureC,
      weatherCode,
      weatherLabel: label,
      weatherCondition: "hot",
      timeSlot: clock.timeSlot,
      timeSlotLabel: clock.timeSlotLabel,
      isWeekend: clock.isWeekend,
      isLiveWeather: Boolean(live),
      badgeText: `${clock.timeSlotLabel} calurosa · ${tempBadge}`,
      headline:
        clock.timeSlot === "lunch"
          ? `Mediodía soleado en ${cityName}: almuerzos y bebidas frías`
          : `Calor en ${cityName}: combos frescos y bien helados`,
      subtitle: "Refréscate con jugos, gaseosas bien frías, helados, ensaladas y combos ligeros.",
      illustrationSrc: "/images/feed/clay-sunny-midday.webp",
      illustrationAlt: "Ilustración 3D de día soleado con bebida fría y comida fresca",
      accentTint: "sunny",
      boostKeywords: ["bebida", "refresco", "jugo", "agua", "coca", "sprite", "helado", "ensalada", "fresco", "almuerzo", "combo"],
      boostCategories: ["bebidas", "helados_postres", "saludable", "comida_casera", "sandwiches_combos"],
      preferLunches: clock.timeSlot === "lunch",
      quickTags: [
        { id: "hot-promos", label: "Promos hoy", href: "#promos" },
        { id: "hot-bebidas", label: "Bebidas frías", href: `/?categoria=bebidas${baseCityParam}#restaurantes` },
        { id: "hot-almuerzos", label: "Almuerzos", href: `/?categoria=comida_casera${baseCityParam}#restaurantes` },
        { id: "hot-postres", label: "Helados y postres", href: `/?categoria=helados_postres${baseCityParam}#restaurantes` },
      ],
    };
  }

  // Pleasant weather — tailor strictly by Bolivia time of day & weekend
  if (clock.timeSlot === "breakfast") {
    return {
      city: cityName,
      temperatureC,
      weatherCode,
      weatherLabel: label,
      weatherCondition: "pleasant",
      timeSlot: clock.timeSlot,
      timeSlotLabel: clock.timeSlotLabel,
      isWeekend: clock.isWeekend,
      isLiveWeather: Boolean(live),
      badgeText: `Buenos días · ${tempBadge}`,
      headline: `Arranca el día en ${cityName} con café y desayunos`,
      subtitle: "Salteñas, cafeterías, jugos recién hechos y locales que ya están abiertos cerca de ti.",
      illustrationSrc: "/images/feed/clay-sunny-midday.webp",
      illustrationAlt: "Ilustración 3D de mañana soleada",
      accentTint: "sunny",
      boostKeywords: ["cafe", "desayuno", "saltena", "jugo", "tostada", "sandwich", "pan"],
      boostCategories: ["cafeteria", "bebidas", "sandwiches_combos"],
      preferLunches: false,
      quickTags: [
        { id: "am-promos", label: "Promos hoy", href: "#promos" },
        { id: "am-cafe", label: "Cafetería", href: `/?categoria=cafeteria${baseCityParam}#restaurantes` },
        { id: "am-bebidas", label: "Jugos y bebidas", href: `/?categoria=bebidas${baseCityParam}#restaurantes` },
        { id: "am-combos", label: "Sandwiches", href: `/?categoria=sandwiches_combos${baseCityParam}#restaurantes` },
      ],
    };
  }

  if (clock.timeSlot === "lunch") {
    return {
      city: cityName,
      temperatureC,
      weatherCode,
      weatherLabel: label,
      weatherCondition: "pleasant",
      timeSlot: clock.timeSlot,
      timeSlotLabel: clock.timeSlotLabel,
      isWeekend: clock.isWeekend,
      isLiveWeather: Boolean(live),
      badgeText: `Hora del almuerzo · ${tempBadge}`,
      headline: `¿Qué almorzamos hoy en ${cityName}?`,
      subtitle: "Menús del día, pollo broaster, combos rápidos y platos listos para pedir sin filas.",
      illustrationSrc: "/images/feed/clay-sunny-midday.webp",
      illustrationAlt: "Ilustración 3D de mediodía y almuerzo",
      accentTint: "sunny",
      boostKeywords: ["almuerzo", "menu", "pollo", "broaster", "combo", "casera", "hamburg", "pizza"],
      boostCategories: ["comida_casera", "pollo_frito", "sandwiches_combos", "hamburguesas"],
      preferLunches: true,
      quickTags: [
        { id: "lunch-promos", label: "Promos hoy", href: "#promos" },
        { id: "lunch-almuerzos", label: "Almuerzos", href: `/?categoria=comida_casera${baseCityParam}#restaurantes` },
        { id: "lunch-pollo", label: "Pollo y alitas", href: `/?categoria=pollo_frito${baseCityParam}#restaurantes` },
        { id: "lunch-burgers", label: "Hamburguesas", href: `/?categoria=hamburguesas${baseCityParam}#restaurantes` },
      ],
    };
  }

  if (clock.timeSlot === "dinner" || clock.isWeekend) {
    return {
      city: cityName,
      temperatureC,
      weatherCode,
      weatherLabel: label,
      weatherCondition: "pleasant",
      timeSlot: clock.timeSlot,
      timeSlotLabel: clock.timeSlotLabel,
      isWeekend: clock.isWeekend,
      isLiveWeather: Boolean(live),
      badgeText: `${clock.isWeekend ? "Plan de finde" : "Para esta noche"} · ${tempBadge}`,
      headline: clock.isWeekend
        ? `Plan de finde en ${cityName}: combos para compartir`
        : `Para esta noche en ${cityName}: pide directo sin comisiones`,
      subtitle: "Pizzas familiares, alitas con salsa, hamburguesas y promos activas listas para entregar.",
      illustrationSrc: "/images/feed/clay-rainy-comfort.webp",
      illustrationAlt: "Ilustración 3D de cena y combos para compartir",
      accentTint: "warm",
      boostKeywords: ["pizza", "alita", "combo", "familiar", "junte", "hamburg", "pollo", "promo"],
      boostCategories: ["pizzas", "pollo_frito", "hamburguesas", "sandwiches_combos"],
      preferLunches: false,
      quickTags: [
        { id: "pm-promos", label: "Promos de hoy", href: "#promos" },
        { id: "pm-pizzas", label: "Pizzas", href: `/?categoria=pizzas${baseCityParam}#restaurantes` },
        { id: "pm-alitas", label: "Alitas y pollo", href: `/?categoria=pollo_frito${baseCityParam}#restaurantes` },
        { id: "pm-burgers", label: "Hamburguesas", href: `/?categoria=hamburguesas${baseCityParam}#restaurantes` },
      ],
    };
  }

  return {
    city: cityName,
    temperatureC,
    weatherCode,
    weatherLabel: label,
    weatherCondition: "pleasant",
    timeSlot: clock.timeSlot,
    timeSlotLabel: clock.timeSlotLabel,
    isWeekend: clock.isWeekend,
    isLiveWeather: Boolean(live),
    badgeText: `Antojo de la tarde · ${tempBadge}`,
    headline: `Tarde agradable en ${cityName}: date un gusto ahora`,
    subtitle: "Café, postres, snacks, pizzas y promos locales recién activadas cerca de ti.",
    illustrationSrc: "/images/feed/clay-sunny-midday.webp",
    illustrationAlt: "Ilustración 3D de tarde agradable",
    accentTint: "warm",
    boostKeywords: ["cafe", "postre", "helado", "pizza", "alita", "hamburg", "combo", "bebida"],
    boostCategories: ["cafeteria", "helados_postres", "pizzas", "pollo_frito", "hamburguesas"],
    preferLunches: false,
    quickTags: [
      { id: "aft-promos", label: "Promos hoy", href: "#promos" },
      { id: "aft-cafe", label: "Café y postres", href: `/?categoria=cafeteria${baseCityParam}#restaurantes` },
      { id: "aft-pizzas", label: "Pizzas", href: `/?categoria=pizzas${baseCityParam}#restaurantes` },
      { id: "aft-pollo", label: "Pollo y alitas", href: `/?categoria=pollo_frito${baseCityParam}#restaurantes` },
    ],
  };
}

function hasRealPhoto(imageUrl?: string) {
  if (!imageUrl) return false;
  const lowered = imageUrl.toLowerCase();
  return (
    (imageUrl.startsWith("http") || imageUrl.startsWith("/")) &&
    !lowered.includes("defalut") &&
    !lowered.includes("default") &&
    !lowered.includes("imagendefault")
  );
}

export function selectContextualDishes(dishes: PublicDishCard[], context: FeedWeatherContext, limit = 4): PublicDishCard[] {
  const scored = dishes
    .filter((dish) => dish.price >= 2) // avoid test penny items like Bs 0.50
    .map((dish) => {
      const haystack = normalizeText(`${dish.name} ${dish.description} ${dish.categoryName ?? ""} ${dish.restaurantName}`);
      let score = Math.min(dish.orderCount, 30) * 1.4;

      if (hasRealPhoto(dish.imageUrl)) score += 35;
      if (dish.productKind === "promotion") score += 22;
      if (context.preferLunches && dish.productKind === "lunch") score += 28;
      if (dish.compareAtPrice && dish.compareAtPrice > dish.price) score += 16;

      for (const kw of context.boostKeywords) {
        if (haystack.includes(kw)) {
          score += 12;
        }
      }

      return { dish, score };
    })
    .sort((left, right) => right.score - left.score);

  // Encourage diversity across restaurants when possible
  const selected: PublicDishCard[] = [];
  const perRestaurant = new Map<string, number>();

  for (const entry of scored) {
    const count = perRestaurant.get(entry.dish.restaurantId) ?? 0;
    if (count >= 2 && scored.length > limit) continue;
    selected.push(entry.dish);
    perRestaurant.set(entry.dish.restaurantId, count + 1);
    if (selected.length >= limit) break;
  }

  if (selected.length < limit) {
    for (const entry of scored) {
      if (selected.some((item) => item.id === entry.dish.id)) continue;
      selected.push(entry.dish);
      if (selected.length >= limit) break;
    }
  }

  return selected;
}

export function sortRestaurantsByContext(restaurants: PublicRestaurantCard[], context: FeedWeatherContext): PublicRestaurantCard[] {
  return [...restaurants].sort((left, right) => {
    const scoreOf = (card: PublicRestaurantCard) => {
      let score = card.isTemporarilyClosed ? -100 : 0;
      if (card.currentAnnouncement?.type === "announcement") score += 20;
      if (context.boostCategories.includes(card.primaryCategory)) score += 15;
      const haystack = normalizeText(`${card.restaurant.name} ${card.primaryCategoryLabel} ${card.categories.join(" ")} ${card.popularProducts.join(" ")}`);
      for (const kw of context.boostKeywords) {
        if (haystack.includes(kw)) score += 4;
      }
      score += Math.min(card.visits7d, 40) * 0.5;
      return score;
    };

    return scoreOf(right) - scoreOf(left);
  });
}
