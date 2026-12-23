"use client";

import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  Check,
  Clock3,
  Home,
  MapPin,
  Megaphone,
  Minus,
  Plus,
  QrCode,
  ReceiptText,
  Search,
  ShoppingBag,
  Tag,
  Trash2,
  UserRound,
  UsersRound,
  Wallet,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { PublicCustomerAccountButton } from "@/components/customer/PublicCustomerAccountButton";
import {
  BARS_BEBIDAS,
  BARS_BURGERS,
  BARS_DEMO_ANNOUNCEMENTS,
  BARS_DEMO_PROMOS,
  BARS_EXTRAS,
  BARS_FRIES,
  BARS_POSTRES,
  type BarsAnnouncementItem,
  type BarsBurgerItem,
  type BarsExtraItem,
  type BarsPromoItem,
  type BarsSimpleItem,
  type BurgerModeKey,
  type BurgerSizeKey,
} from "./bars-menu-data";
import { cn } from "@/lib/utils/cn";

type CategoryTab = "all" | "burgers" | "fries" | "bebidas" | "extras" | "postres";

type CartLine = {
  uid: string;
  title: string;
  subtitle: string;
  unitPrice: number;
  quantity: number;
  imageSrc?: string;
};

type ActiveBurgerModal = {
  burger: BarsBurgerItem;
  size: BurgerSizeKey;
  mode: BurgerModeKey;
  extras: string[];
  notes: string;
  quantity: number;
};

const MODE_LABELS: Record<BurgerModeKey, { short: string; full: string; helper: string }> = {
  solo: { short: "Solo", full: "Solo Burger", helper: "Hamburguesa individual" },
  papas: { short: "+ Papas", full: "+ Papa Frita", helper: "Incluye porción de papas" },
  combo: { short: "En Combo", full: "EN COMBO", helper: "Burger + Papas + Bebida" },
};

function formatBs(value: number) {
  return `Bs ${value}`;
}

function BurgerIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2.1"
      viewBox="0 0 24 24"
    >
      <path d="M4 11a8 8 0 0 1 16 0H4Z" />
      <path d="M3 14.5h18" />
      <path d="M5 17.5h14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2Z" />
    </svg>
  );
}

type PreviewScenario = "normal" | "promo" | "closure";

export function BarsMenuExperience({
  displayFontClass,
  promos: externalPromos,
  announcement: externalAnnouncement,
  showScenarioPreview = true,
}: {
  displayFontClass: string;
  promos?: BarsPromoItem[];
  announcement?: BarsAnnouncementItem | null;
  showScenarioPreview?: boolean;
}) {
  const [scenario, setScenario] = useState<PreviewScenario>("normal");
  const [dismissedAnnouncementId, setDismissedAnnouncementId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<CategoryTab>("all");
  const [query, setQuery] = useState("");
  const [sizePreviewByBurger, setSizePreviewByBurger] = useState<Record<string, BurgerSizeKey>>({});
  const [burgerModal, setBurgerModal] = useState<ActiveBurgerModal | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [fulfillment, setFulfillment] = useState<"mesa" | "delivery" | "recojo">("mesa");
  const [paymentMethod, setPaymentMethod] = useState<"qr" | "efectivo">("qr");
  const [orderConfirmed, setOrderConfirmed] = useState(false);

  const [cart, setCart] = useState<CartLine[]>([
    {
      uid: "seed-cheese-nbacon",
      title: "CHEESE N'BACON",
      subtitle: "M (130 gr.) · En Combo · + Tocino",
      unitPrice: 46,
      quantity: 1,
      imageSrc: "/demo/bars/cheese-bacon-macro.webp",
    },
    {
      uid: "seed-wild-style",
      title: "WILD STYLE",
      subtitle: "Fries",
      unitPrice: 28,
      quantity: 1,
      imageSrc: "/demo/bars/fries-flying.webp",
    },
  ]);

  const normalizedQuery = query.trim().toLowerCase();

  const filteredBurgers = useMemo(() => {
    if (!normalizedQuery) return BARS_BURGERS;
    return BARS_BURGERS.filter(
      (item) =>
        item.name.toLowerCase().includes(normalizedQuery) ||
        item.description.toLowerCase().includes(normalizedQuery),
    );
  }, [normalizedQuery]);

  const featuredBurgers = useMemo(
    () => filteredBurgers.filter((item) => item.featured),
    [filteredBurgers],
  );
  const classicBurgers = useMemo(
    () => filteredBurgers.filter((item) => !item.featured),
    [filteredBurgers],
  );

  const filteredFries = useMemo(
    () =>
      BARS_FRIES.filter(
        (item) =>
          !normalizedQuery ||
          item.name.toLowerCase().includes(normalizedQuery) ||
          (item.description ?? "").toLowerCase().includes(normalizedQuery),
      ),
    [normalizedQuery],
  );

  const filteredBebidas = useMemo(
    () =>
      BARS_BEBIDAS.filter(
        (item) =>
          !normalizedQuery ||
          item.name.toLowerCase().includes(normalizedQuery) ||
          (item.description ?? "").toLowerCase().includes(normalizedQuery),
      ),
    [normalizedQuery],
  );

  const filteredPostres = useMemo(
    () =>
      BARS_POSTRES.filter(
        (item) =>
          !normalizedQuery ||
          item.name.toLowerCase().includes(normalizedQuery) ||
          (item.description ?? "").toLowerCase().includes(normalizedQuery),
      ),
    [normalizedQuery],
  );

  const filteredExtras = useMemo(
    () =>
      BARS_EXTRAS.filter(
        (item) =>
          !normalizedQuery ||
          item.name.toLowerCase().includes(normalizedQuery) ||
          (item.detail ?? "").toLowerCase().includes(normalizedQuery),
      ),
    [normalizedQuery],
  );

  const activePromos = useMemo(() => {
    if (externalPromos !== undefined) return externalPromos;
    return scenario === "promo" ? BARS_DEMO_PROMOS : [];
  }, [externalPromos, scenario]);

  const activeAnnouncement = useMemo<BarsAnnouncementItem | null>(() => {
    if (externalAnnouncement !== undefined) return externalAnnouncement;
    if (scenario === "promo") return BARS_DEMO_ANNOUNCEMENTS.announcement;
    if (scenario === "closure") return BARS_DEMO_ANNOUNCEMENTS.closure;
    return null;
  }, [externalAnnouncement, scenario]);

  const isClosedTemporarily = activeAnnouncement?.type === "closure";
  const showAnnouncementModal = Boolean(activeAnnouncement && dismissedAnnouncementId !== activeAnnouncement.id);

  const cartCount = useMemo(() => cart.reduce((acc, item) => acc + item.quantity, 0), [cart]);
  const cartTotal = useMemo(() => cart.reduce((acc, item) => acc + item.unitPrice * item.quantity, 0), [cart]);

  function addPromoToCart(promo: BarsPromoItem) {
    const uid = `promo-${promo.id}`;
    setOrderConfirmed(false);
    setCart((prev) => {
      const existing = prev.find((line) => line.uid === uid);
      if (existing) {
        return prev.map((line) => (line.uid === uid ? { ...line, quantity: line.quantity + 1 } : line));
      }
      return [
        ...prev,
        {
          uid,
          title: promo.title,
          subtitle: promo.badge,
          unitPrice: promo.price,
          quantity: 1,
          imageSrc: promo.imageSrc,
        },
      ];
    });
  }

  function openBurgerCustomizer(burger: BarsBurgerItem, preferredSize?: BurgerSizeKey, preferredMode: BurgerModeKey = "combo") {
    const resolvedSize = preferredSize && burger.sizes.some((s) => s.size === preferredSize) ? preferredSize : burger.sizes[0].size;
    setBurgerModal({
      burger,
      size: resolvedSize,
      mode: preferredMode,
      extras: [],
      notes: "",
      quantity: 1,
    });
  }

  function addSimpleToCart(item: BarsSimpleItem, priceOverride?: number, variantLabel?: string) {
    const price = priceOverride ?? item.price;
    const uid = `${item.id}-${variantLabel ?? "std"}`;
    setOrderConfirmed(false);
    setCart((prev) => {
      const existing = prev.find((line) => line.uid === uid);
      if (existing) {
        return prev.map((line) => (line.uid === uid ? { ...line, quantity: line.quantity + 1 } : line));
      }
      return [
        ...prev,
        {
          uid,
          title: item.name,
          subtitle: variantLabel ?? (item.category === "fries" ? "Fries" : item.category === "bebidas" ? "Bebida" : "Postre"),
          unitPrice: price,
          quantity: 1,
          imageSrc: item.imageSrc,
        },
      ];
    });
  }

  function addExtraStandalone(extra: BarsExtraItem) {
    const uid = `extra-${extra.id}`;
    setOrderConfirmed(false);
    setCart((prev) => {
      const existing = prev.find((line) => line.uid === uid);
      if (existing) {
        return prev.map((line) => (line.uid === uid ? { ...line, quantity: line.quantity + 1 } : line));
      }
      return [
        ...prev,
        {
          uid,
          title: extra.name,
          subtitle: extra.detail ?? "Extra",
          unitPrice: extra.price,
          quantity: 1,
        },
      ];
    });
  }

  function commitBurgerModal() {
    if (!burgerModal) return;
    const sizePricing = burgerModal.burger.sizes.find((s) => s.size === burgerModal.size) ?? burgerModal.burger.sizes[0];
    const basePrice = sizePricing[burgerModal.mode];
    const selectedExtras = BARS_EXTRAS.filter((e) => burgerModal.extras.includes(e.id));
    const extrasSum = selectedExtras.reduce((acc, e) => acc + e.price, 0);
    const unitPrice = basePrice + extrasSum;

    const subtitleParts = [
      `${sizePricing.size} (${sizePricing.grams})`,
      MODE_LABELS[burgerModal.mode].full,
      ...selectedExtras.map((e) => `+ ${e.name.replace("TOPPING: ", "")}`),
      burgerModal.notes.trim() ? `“${burgerModal.notes.trim()}”` : "",
    ].filter(Boolean);

    const uid = `${burgerModal.burger.id}-${sizePricing.size}-${burgerModal.mode}-${burgerModal.extras.sort().join(",")}-${burgerModal.notes.trim()}`;
    setOrderConfirmed(false);
    setCart((prev) => {
      const existing = prev.find((line) => line.uid === uid);
      if (existing) {
        return prev.map((line) => (line.uid === uid ? { ...line, quantity: line.quantity + burgerModal.quantity } : line));
      }
      return [
        ...prev,
        {
          uid,
          title: burgerModal.burger.name,
          subtitle: subtitleParts.join(" · "),
          unitPrice,
          quantity: burgerModal.quantity,
          imageSrc: burgerModal.burger.imageSrc ?? "/demo/bars/hero-burger.webp",
        },
      ];
    });
    setBurgerModal(null);
  }

  function updateCartQty(uid: string, delta: number) {
    setOrderConfirmed(false);
    setCart((prev) =>
      prev
        .map((line) => (line.uid === uid ? { ...line, quantity: line.quantity + delta } : line))
        .filter((line) => line.quantity > 0),
    );
  }

  const showBurgers = activeTab === "all" || activeTab === "burgers";
  const showFries = activeTab === "all" || activeTab === "fries";
  const showBebidas = activeTab === "all" || activeTab === "bebidas";
  const showExtras = activeTab === "all" || activeTab === "extras";
  const showPostres = activeTab === "all" || activeTab === "postres";

  return (
    <div
      className="relative min-h-screen overflow-x-clip bg-[#080808] text-white selection:bg-[#EE8005] selection:text-black"
      data-restaurant-theme="bars"
    >
      {/* Blurred Atmospheric Charcoal Smokehouse Backdrop (user requested soft blurred background!) */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <Image
          alt=""
          className="scale-110 object-cover opacity-[0.22] blur-[7px] saturate-75"
          fill
          priority
          sizes="100vw"
          src="/demo/bars/bars-portada.webp"
        />
        {/* Subtle dark grill diamond mesh + soft vignette + warm ember top/bottom aura */}
        <div
          className="absolute inset-0 opacity-35"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.09) 1px, transparent 0)",
            backgroundSize: "18px 18px",
          }}
        />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_78%_14%,rgba(238,128,5,0.22)_0%,transparent_44%),radial-gradient(circle_at_12%_86%,rgba(238,128,5,0.14)_0%,transparent_48%),linear-gradient(180deg,rgba(6,6,6,0.68)_0%,rgba(10,10,10,0.88)_42%,rgba(8,8,8,0.96)_100%)]" />
      </div>

      {/* Sticky Top Brand Header — seamless #080808 safe-area + real BARS & yopido.shop logos */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#080808]/90 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2.5 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3.5">
            <a className="flex shrink-0 items-center" href="#bars-top">
              <Image
                alt="BARS"
                className="h-7 w-auto object-contain sm:h-9"
                height={44}
                priority
                src="/demo/bars/bars-logo.webp"
                width={130}
              />
            </a>
            <span aria-hidden="true" className="h-5 w-px shrink-0 bg-white/15" />
            <Link
              aria-label="Ir a yopido.shop"
              className="flex min-w-0 shrink items-center opacity-85 transition hover:opacity-100"
              href="/"
            >
              <BrandLogo className="h-4 w-auto max-w-[92px] sm:h-5 sm:max-w-[116px]" priority variant="dark" />
            </Link>
          </div>

          <div className="relative flex shrink-0 items-center gap-2 sm:gap-2.5">
            {isClosedTemporarily ? (
              <button
                className="hidden items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-200 transition hover:bg-amber-500/25 md:inline-flex"
                onClick={() => setDismissedAnnouncementId(null)}
                type="button"
              >
                <AlertCircle className="h-3.5 w-3.5 text-amber-400" />
                Cerrado temporalmente
              </button>
            ) : activeAnnouncement ? (
              <button
                className="hidden items-center gap-1.5 rounded-full border border-[#EE8005]/40 bg-[#EE8005]/15 px-3 py-1.5 text-xs font-bold text-[#EE8005] transition hover:bg-[#EE8005]/25 md:inline-flex"
                onClick={() => setDismissedAnnouncementId(null)}
                type="button"
              >
                <Megaphone className="h-3.5 w-3.5" />
                Ver anuncio
              </button>
            ) : (
              <span className="hidden items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-300 md:inline-flex">
                <Clock3 className="h-3.5 w-3.5" />
                Abierto hoy
              </span>
            )}
            <button
              className="hidden items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.07] px-3.5 py-2 text-xs font-bold text-white transition hover:border-[#EE8005]/60 hover:bg-white/[0.12] sm:inline-flex"
              onClick={() => setCartOpen(true)}
              type="button"
            >
              <UsersRound className="h-3.5 w-3.5 text-[#EE8005]" />
              Pedido grupal
            </button>

            {/* Discrete dark-themed menu for Pedidos / Perfil / Inicio (replaces white bottom bar) */}
            <button
              aria-expanded={accountMenuOpen}
              aria-label="Mi cuenta y accesos"
              className={cn(
                "grid h-10 w-10 place-items-center rounded-full border transition",
                accountMenuOpen
                  ? "border-[#EE8005] bg-[#EE8005]/20 text-[#EE8005]"
                  : "border-white/15 bg-white/[0.07] text-white/85 hover:border-[#EE8005]/60 hover:text-white",
              )}
              onClick={() => setAccountMenuOpen((prev) => !prev)}
              type="button"
            >
              {accountMenuOpen ? <X className="h-4 w-4" /> : <UserRound className="h-4 w-4" />}
            </button>

            <button
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[#EE8005] px-3.5 text-xs font-black uppercase tracking-wide text-black shadow-[0_8px_24px_-6px_rgba(238,128,5,0.65)] transition hover:brightness-110 active:scale-[0.98] sm:gap-2 sm:px-4"
              onClick={() => {
                setAccountMenuOpen(false);
                setCartOpen(true);
              }}
              type="button"
            >
              <ShoppingBag className="h-4 w-4 stroke-[2.5]" />
              <span className="hidden min-[380px]:inline">Tu pedido</span>
              {cartCount > 0 ? (
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-black px-1.5 text-[11px] font-black text-[#EE8005]">
                  {cartCount}
                </span>
              ) : null}
            </button>

            {accountMenuOpen ? (
              <div className="absolute right-0 top-[calc(100%+10px)] z-50 w-56 overflow-hidden rounded-2xl border border-white/15 bg-[#141416]/95 p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.85)] backdrop-blur-xl">
                <PublicCustomerAccountButton
                  buttonClassName="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-bold text-white transition hover:bg-white/10"
                  buttonContent={
                    <>
                      <ReceiptText className="h-4 w-4 text-[#EE8005]" />
                      Mis pedidos
                    </>
                  }
                  initialPanel="orders"
                  tone="onPrimary"
                />
                <PublicCustomerAccountButton
                  buttonClassName="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-bold text-white transition hover:bg-white/10"
                  buttonContent={
                    <>
                      <UserRound className="h-4 w-4 text-[#EE8005]" />
                      Mi perfil
                    </>
                  }
                  initialPanel="profile"
                  tone="onPrimary"
                />
                <button
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-bold text-white transition hover:bg-white/10 sm:hidden"
                  onClick={() => {
                    setAccountMenuOpen(false);
                    setCartOpen(true);
                  }}
                  type="button"
                >
                  <UsersRound className="h-4 w-4 text-[#EE8005]" />
                  Pedido grupal
                </button>
                <div className="my-1 border-t border-white/10" />
                <Link
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-bold text-white/75 transition hover:bg-white/10 hover:text-white"
                  href="/"
                  onClick={() => setAccountMenuOpen(false)}
                >
                  <Home className="h-4 w-4 text-[#C7F000]" />
                  Volver a yopido.shop
                </Link>
              </div>
            ) : null}
          </div>
        </div>
      </header>

      {/* HERO SECTION — Proposal C Immersive Smokehouse + Blurred Portada + Floating Cutout Burger (SIN FONDO!) */}
      <section className="relative z-10 overflow-hidden border-b border-white/10" id="bars-top">
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 pb-12 pt-8 sm:px-6 sm:pb-16 sm:pt-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-10 lg:px-8 lg:pb-20 lg:pt-14">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#EE8005]/40 bg-[#EE8005]/15 px-3 py-1 text-xs font-extrabold uppercase tracking-[0.12em] text-[#EE8005]">
                <BurgerIcon className="h-3.5 w-3.5" />
                Hamburguesería · Cochabamba
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-xs font-semibold text-white/80">
                <QrCode className="h-3.5 w-3.5 text-[#EE8005]" />
                Mesa QR · Delivery · Recojo
              </span>
            </div>

            {/* Iconic BARS burger-bun stacked slogan from portada.psd */}
            <div className="space-y-3">
              <p className={cn(displayFontClass, "text-5xl font-black uppercase leading-[0.9] tracking-tight text-white sm:text-6xl lg:text-7xl")}>
                NO NOS MERECEN{" "}
                <span className="text-[#EE8005]">PERO SÍ NOS NECESITAN</span>
              </p>
              <p className="max-w-xl text-sm leading-relaxed text-white/75 sm:text-base">
                Carne a la parrilla, queso cheddar derretido, tocino crocante y nuestra salsa especial BARS. Toca cualquier burger para elegir tamaño, combo o extras al instante.
              </p>
            </div>

            {/* Signature M / G size medallions */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <div className="inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-[#19191B]/90 py-1.5 pl-1.5 pr-4 backdrop-blur-md">
                <span className={cn(displayFontClass, "grid h-8 w-8 place-items-center rounded-full bg-[#EE8005] text-lg font-black text-black")}>
                  M
                </span>
                <span className="text-xs font-extrabold uppercase tracking-wider text-white">
                  Tamaño <span className="text-[#EE8005]">130 gr.</span>
                </span>
              </div>
              <div className="inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-[#19191B]/90 py-1.5 pl-1.5 pr-4 backdrop-blur-md">
                <span className={cn(displayFontClass, "grid h-8 w-8 place-items-center rounded-full bg-white text-lg font-black text-black")}>
                  G
                </span>
                <span className="text-xs font-extrabold uppercase tracking-wider text-white">
                  Tamaño <span className="text-[#EE8005]">200 gr.</span>
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <a
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#EE8005] px-6 text-sm font-black uppercase tracking-wide text-black shadow-[0_12px_32px_-8px_rgba(238,128,5,0.7)] transition hover:brightness-110"
                href="#carta"
              >
                Ver la carta
                <ArrowDown className="h-4 w-4 stroke-[2.5]" />
              </a>

              {/* Smart secondary CTA: goes straight to Promos when active promos exist, otherwise Armar Heart Attack */}
              {activePromos.length > 0 ? (
                <a
                  className="inline-flex min-h-12 items-center gap-2 rounded-full border border-[#EE8005]/50 bg-[#EE8005]/12 px-5 text-sm font-black text-white backdrop-blur-md transition hover:border-[#EE8005] hover:bg-[#EE8005]/20"
                  href="#promos"
                >
                  <Tag className="h-4 w-4 text-[#EE8005]" />
                  Promos activas ({activePromos.length})
                </a>
              ) : (
                <button
                  className="inline-flex min-h-12 items-center gap-2 rounded-full border border-white/20 bg-white/[0.06] px-5 text-sm font-bold text-white backdrop-blur-md transition hover:border-[#EE8005] hover:bg-white/[0.12]"
                  onClick={() => openBurgerCustomizer(BARS_BURGERS[0], "G", "combo")}
                  type="button"
                >
                  <BurgerIcon className="h-4 w-4 text-[#EE8005]" />
                  Armar Heart Attack
                </button>
              )}
            </div>
          </div>

          {/* FLOATING CUTOUT HERO BURGER — ZERO BOX / ZERO BACKGROUND! */}
          <div className="relative mx-auto flex w-full max-w-[520px] items-center justify-center py-2">
            {/* Warm blurred flame aura behind the cutout burger */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute h-64 w-64 rounded-full bg-[#EE8005]/30 blur-[72px] sm:h-80 sm:w-80"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-4 top-2 h-28 w-28 opacity-20"
            >
              <Image alt="" className="object-contain" fill src="/demo/bars/bars-icon.webp" />
            </div>

            <div className="relative z-10 w-full">
              <Image
                alt="Hamburguesa BARS doble carne, cheddar fundido, tocino y papas fritas"
                className="onboarding-float mx-auto h-auto w-[92%] max-w-[460px] object-contain drop-shadow-[0_28px_36px_rgba(0,0,0,0.92)]"
                height={509}
                priority
                src="/demo/bars/hero-burger.webp"
                width={760}
              />

              {/* Floating subtle price callout pill using real BARS Cristo-A mark (no AI flame icon) */}
              <button
                className="absolute -bottom-2 left-2 inline-flex items-center gap-2.5 rounded-2xl border border-white/15 bg-[#141416]/90 px-3.5 py-2 text-left shadow-2xl backdrop-blur-xl transition hover:border-[#EE8005] sm:left-4"
                onClick={() => openBurgerCustomizer(BARS_BURGERS[2], "G", "combo")}
                type="button"
              >
                <span className="grid h-9 w-9 place-items-center overflow-hidden rounded-xl bg-black/80 p-1.5 ring-1 ring-[#EE8005]/40">
                  <Image alt="" className="h-full w-full object-contain" height={28} src="/demo/bars/bars-icon.webp" width={28} />
                </span>
                <span>
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-white/65">
                    Recomendada
                  </span>
                  <span className="block text-sm font-black text-white">
                    BARS KING · <span className="text-[#EE8005]">Combo Bs 51</span>
                  </span>
                </span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* STICKY CATEGORY NAV + SEARCH */}
      <div className="sticky top-[61px] z-30 border-b border-white/10 bg-[#0B0B0C]/85 backdrop-blur-xl sm:top-[65px]" id="carta">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="public-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            {(
              [
                ["all", "Todo el menú"],
                ["burgers", "Burgers"],
                ["fries", "Fries"],
                ["bebidas", "Bebidas"],
                ["extras", "Extras"],
                ["postres", "Postres"],
              ] as [CategoryTab, string][]
            ).map(([key, label]) => (
              <button
                className={cn(
                  "shrink-0 rounded-full px-4 py-2 text-xs font-black uppercase tracking-wider transition",
                  activeTab === key
                    ? "bg-[#EE8005] text-black shadow-[0_6px_20px_-6px_rgba(238,128,5,0.75)]"
                    : "border border-white/12 bg-white/[0.05] text-white/80 hover:border-white/30 hover:text-white",
                )}
                key={key}
                onClick={() => setActiveTab(key)}
                type="button"
              >
                {label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64 lg:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
            <input
              aria-label="Buscar en el menú de BARS"
              className="h-10 w-full rounded-full border border-white/15 bg-white/[0.06] pl-10 pr-4 text-xs font-medium text-white placeholder:text-white/45 outline-none transition focus:border-[#EE8005] focus:bg-white/[0.1]"
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar burger, papas, bebida…"
              type="search"
              value={query}
            />
          </div>
        </div>
      </div>

      {/* MAIN MENU CONTENT */}
      <main className="relative z-10 mx-auto max-w-7xl space-y-16 px-4 pb-32 pt-10 sm:px-6 sm:pt-14 lg:px-8">
        {/* 0. ACTIVE PROMOS SECTION — Appears automatically when owner activates promos */}
        {activePromos.length > 0 ? (
          <section className="space-y-6" id="promos">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-[0.18em] text-[#EE8005]">
                  <Tag className="h-3.5 w-3.5" />
                  Solo por hoy
                </p>
                <h2 className={cn(displayFontClass, "mt-1 text-4xl font-black uppercase tracking-tight text-white sm:text-5xl")}>
                  PROMOS ACTIVAS
                </h2>
              </div>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              {activePromos.map((promo) => (
                <div
                  className="group relative flex flex-col justify-between gap-4 rounded-[28px] border border-[#EE8005]/45 bg-[#171412]/90 p-5 backdrop-blur-md transition hover:border-[#EE8005] sm:flex-row sm:items-center sm:p-6"
                  key={promo.id}
                >
                  <div className="min-w-0 flex-1 space-y-2">
                    <span className="inline-flex items-center rounded-full bg-[#EE8005] px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wider text-black">
                      {promo.badge}
                    </span>
                    <h3 className={cn(displayFontClass, "text-3xl font-black uppercase leading-none text-white")}>
                      {promo.title}
                    </h3>
                    <p className="text-xs leading-relaxed text-white/75">{promo.subtitle}</p>
                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <span className="text-2xl font-black tabular-nums text-[#EE8005]">
                        {formatBs(promo.price)}
                      </span>
                      {promo.compareAtPrice ? (
                        <span className="text-sm font-bold tabular-nums text-white/45 line-through">
                          {formatBs(promo.compareAtPrice)}
                        </span>
                      ) : null}
                      <button
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#EE8005] px-4 text-xs font-black uppercase text-black transition hover:brightness-110"
                        onClick={() => addPromoToCart(promo)}
                        type="button"
                      >
                        <Plus className="h-3.5 w-3.5 stroke-[3]" />
                        Agregar promo
                      </button>
                    </div>
                  </div>

                  {promo.imageSrc ? (
                    <div className="relative mx-auto h-32 w-36 shrink-0 sm:mx-0">
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-3 rounded-full bg-[#EE8005]/25 blur-2xl"
                      />
                      <Image
                        alt={promo.title}
                        className="relative z-10 h-full w-full object-contain drop-shadow-[0_18px_22px_rgba(0,0,0,0.9)]"
                        fill
                        sizes="150px"
                        src={promo.imageSrc}
                      />
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {/* 1. SIGNATURE BURGERS — Cutout Floating Burgers (SIN FONDO!) */}
        {showBurgers && featuredBurgers.length > 0 ? (
          <section className="relative space-y-8">
            <div className="relative flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-black uppercase tracking-[0.18em] text-[#EE8005]">
                  Estrellas de la parrilla
                </p>
                <h2 className={cn(displayFontClass, "mt-1 text-4xl font-black uppercase tracking-tight text-white sm:text-5xl")}>
                  SIGNATURE BURGERS
                </h2>
              </div>
              <p className="max-w-sm text-xs text-white/65 sm:text-right">
                Toca <span className="font-bold text-white">Solo</span>,{" "}
                <span className="font-bold text-white">+ Papas</span> o{" "}
                <span className="font-bold text-[#EE8005]">En Combo</span> para personalizar al toque.
              </p>
            </div>

            <div className="grid gap-x-6 gap-y-12 pt-4 md:grid-cols-2">
              {featuredBurgers.map((burger) => {
                const selectedSizeKey =
                  sizePreviewByBurger[burger.id] ?? burger.sizes[0].size;
                const activePricing =
                  burger.sizes.find((s) => s.size === selectedSizeKey) ?? burger.sizes[0];

                return (
                  <article
                    className="group relative flex flex-col justify-between rounded-[28px] border border-white/12 bg-[#161618]/80 p-5 pt-6 backdrop-blur-md transition duration-200 hover:border-[#EE8005]/50 hover:bg-[#1B1B1E]/90 sm:p-6"
                    key={burger.id}
                  >
                    {/* Cutout burger breaking ABOVE & RIGHT — SIN FONDO! */}
                    <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
                      <div className="min-w-0 flex-1 space-y-2.5 sm:pr-2">
                        <div className="flex flex-wrap items-center gap-2">
                          {burger.badge ? (
                            <span className="rounded-full bg-[#EE8005]/20 px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wider text-[#EE8005] ring-1 ring-[#EE8005]/40">
                              {burger.badge}
                            </span>
                          ) : null}
                          <div className="inline-flex items-center gap-1 rounded-full bg-black/50 p-0.5 ring-1 ring-white/10">
                            {burger.sizes.map((s) => (
                              <button
                                className={cn(
                                  "rounded-full px-2.5 py-0.5 text-[11px] font-black transition",
                                  activePricing.size === s.size
                                    ? "bg-[#EE8005] text-black"
                                    : "text-white/70 hover:text-white",
                                )}
                                key={s.size}
                                onClick={() =>
                                  setSizePreviewByBurger((prev) => ({ ...prev, [burger.id]: s.size }))
                                }
                                type="button"
                              >
                                {s.size} · {s.grams}
                              </button>
                            ))}
                          </div>
                        </div>

                        <h3 className={cn(displayFontClass, "text-3xl font-black uppercase leading-none tracking-tight text-white sm:text-4xl")}>
                          {burger.name}
                        </h3>
                        <p className="text-xs leading-relaxed text-white/70 sm:text-sm">
                          {burger.description}
                        </p>
                      </div>

                      {burger.imageSrc ? (
                        <button
                          aria-label={`Personalizar ${burger.name}`}
                          className="relative mx-auto -mt-2 h-44 w-48 shrink-0 sm:-mr-6 sm:-mt-12 sm:h-48 sm:w-52"
                          onClick={() => openBurgerCustomizer(burger, activePricing.size, "combo")}
                          type="button"
                        >
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-4 rounded-full bg-[#EE8005]/25 blur-2xl transition duration-300 group-hover:bg-[#EE8005]/40"
                          />
                          <Image
                            alt={burger.name}
                            className="relative z-10 h-full w-full object-contain drop-shadow-[0_20px_24px_rgba(0,0,0,0.88)] transition duration-300 group-hover:-translate-y-1.5 group-hover:scale-105"
                            fill
                            sizes="220px"
                            src={burger.imageSrc}
                          />
                        </button>
                      ) : null}
                    </div>

                    {/* Interactive 3-price action bar: Solo | +Papas | EN COMBO (#EE8005) */}
                    <div className="mt-5 grid grid-cols-3 gap-2 border-t border-white/10 pt-4">
                      <button
                        className="flex flex-col items-center justify-center rounded-2xl border border-white/12 bg-black/45 px-2 py-2.5 text-center transition hover:border-white/35 hover:bg-black/75"
                        onClick={() => openBurgerCustomizer(burger, activePricing.size, "solo")}
                        type="button"
                      >
                        <span className="text-[10px] font-bold uppercase tracking-wider text-white/55">
                          Solo Burger
                        </span>
                        <span className="mt-0.5 text-base font-black tabular-nums text-white">
                          {formatBs(activePricing.solo)}
                        </span>
                      </button>

                      <button
                        className="flex flex-col items-center justify-center rounded-2xl border border-white/12 bg-black/45 px-2 py-2.5 text-center transition hover:border-white/35 hover:bg-black/75"
                        onClick={() => openBurgerCustomizer(burger, activePricing.size, "papas")}
                        type="button"
                      >
                        <span className="text-[10px] font-bold uppercase tracking-wider text-white/55">
                          + Papa Frita
                        </span>
                        <span className="mt-0.5 text-base font-black tabular-nums text-white">
                          {formatBs(activePricing.papas)}
                        </span>
                      </button>

                      <button
                        className="flex flex-col items-center justify-center rounded-2xl bg-[#EE8005] px-2 py-2.5 text-center text-black shadow-[0_8px_22px_-8px_rgba(238,128,5,0.8)] transition hover:brightness-110"
                        onClick={() => openBurgerCustomizer(burger, activePricing.size, "combo")}
                        type="button"
                      >
                        <span className="text-[10px] font-black uppercase tracking-wider text-black/80">
                          En Combo
                        </span>
                        <span className="mt-0.5 text-base font-black tabular-nums text-black">
                          {formatBs(activePricing.combo)}
                        </span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ) : null}

        {/* 2. CLÁSICAS DE PARRILLA — Interactive BARS High-Contrast Matrix */}
        {showBurgers && classicBurgers.length > 0 ? (
          <section className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-black uppercase tracking-[0.18em] text-[#EE8005]">
                  Carta completa de hamburguesas
                </p>
                <h2 className={cn(displayFontClass, "mt-1 text-4xl font-black uppercase tracking-tight text-white sm:text-5xl")}>
                  CLÁSICAS Y ESPECIALES
                </h2>
              </div>
              <div className="hidden grid-cols-[54px_84px_84px_92px] items-center gap-2 pr-4 text-center text-[11px] font-black uppercase tracking-wider text-white/60 lg:grid">
                <span>Tam.</span>
                <span>Solo</span>
                <span>+ Papas</span>
                <span className="rounded-full bg-[#EE8005]/20 py-1 text-[#EE8005]">En Combo</span>
              </div>
            </div>

            <div className="grid gap-3.5">
              {classicBurgers.map((burger) => (
                <div
                  className="flex flex-col justify-between gap-4 rounded-[24px] border border-white/10 bg-[#151517]/80 p-4 backdrop-blur-md transition hover:border-[#EE8005]/45 sm:p-5 lg:flex-row lg:items-center"
                  key={burger.id}
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="inline-flex items-center rounded-lg bg-white px-3 py-1">
                      <h3 className={cn(displayFontClass, "text-xl font-black uppercase tracking-wide text-[#EE8005] sm:text-2xl")}>
                        {burger.name}
                      </h3>
                    </div>
                    <p className="max-w-xl text-xs leading-relaxed text-white/75 sm:text-sm">
                      {burger.description}
                    </p>
                  </div>

                  <div className="flex flex-col gap-2">
                    {burger.sizes.map((pricing) => (
                      <div
                        className="grid grid-cols-[44px_repeat(3,minmax(0,1fr))] items-center gap-2 lg:grid-cols-[54px_84px_84px_92px]"
                        key={`${burger.id}-${pricing.size}`}
                      >
                        <span
                          className={cn(
                            displayFontClass,
                            "grid h-10 place-items-center rounded-xl text-xl font-black",
                            pricing.size === "M" ? "bg-[#EE8005] text-black" : "bg-white text-black",
                          )}
                        >
                          {pricing.size}
                        </span>
                        <button
                          className="flex h-10 flex-col items-center justify-center rounded-xl border border-white/15 bg-black/50 text-xs font-black tabular-nums text-white transition hover:border-white/40"
                          onClick={() => openBurgerCustomizer(burger, pricing.size, "solo")}
                          type="button"
                        >
                          <span className="text-[9px] font-bold uppercase text-white/50 lg:hidden">Solo</span>
                          <span>{formatBs(pricing.solo)}</span>
                        </button>
                        <button
                          className="flex h-10 flex-col items-center justify-center rounded-xl border border-white/15 bg-black/50 text-xs font-black tabular-nums text-white transition hover:border-white/40"
                          onClick={() => openBurgerCustomizer(burger, pricing.size, "papas")}
                          type="button"
                        >
                          <span className="text-[9px] font-bold uppercase text-white/50 lg:hidden">+Papas</span>
                          <span>{formatBs(pricing.papas)}</span>
                        </button>
                        <button
                          className="flex h-10 flex-col items-center justify-center rounded-xl bg-[#EE8005] text-xs font-black tabular-nums text-black shadow-[0_6px_18px_-6px_rgba(238,128,5,0.7)] transition hover:brightness-110"
                          onClick={() => openBurgerCustomizer(burger, pricing.size, "combo")}
                          type="button"
                        >
                          <span className="text-[9px] font-black uppercase text-black/75 lg:hidden">Combo</span>
                          <span>{formatBs(pricing.combo)}</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {/* 3. WILD FRIES + Floating Cutout Fries (SIN FONDO!) */}
        {showFries && filteredFries.length > 0 ? (
          <section className="grid items-center gap-8 lg:grid-cols-[320px_minmax(0,1fr)]">
            <div className="relative mx-auto flex w-full max-w-[300px] flex-col items-center text-center lg:items-start lg:text-left">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-6 rounded-full bg-[#EE8005]/25 blur-[60px]"
              />
              <Image
                alt="Papas fritas Wild Style con cheddar y tocino"
                className="relative z-10 h-64 w-auto object-contain drop-shadow-[0_24px_30px_rgba(0,0,0,0.9)] transition duration-300 hover:scale-105 sm:h-72"
                height={320}
                src="/demo/bars/fries-flying.webp"
                width={240}
              />
              <p className="mt-3 text-xs font-black uppercase tracking-[0.18em] text-[#EE8005]">
                Crujientes y cargadas
              </p>
              <h2 className={cn(displayFontClass, "text-4xl font-black uppercase text-white sm:text-5xl")}>
                WILD FRIES
              </h2>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              {filteredFries.map((item) => (
                <div
                  className="flex flex-col justify-between gap-4 rounded-[24px] border border-white/10 bg-[#161618]/85 p-5 backdrop-blur-md transition hover:border-[#EE8005]/50"
                  key={item.id}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className={cn(displayFontClass, "text-2xl font-black uppercase text-[#EE8005]")}>
                        {item.name}
                      </h3>
                      {item.badge ? (
                        <span className="rounded-full bg-[#EE8005]/20 px-2.5 py-0.5 text-[10px] font-black uppercase text-[#EE8005]">
                          {item.badge}
                        </span>
                      ) : null}
                    </div>
                    {item.description ? (
                      <p className="text-xs leading-relaxed text-white/70">{item.description}</p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
                    {item.altPrice ? (
                      <div className="flex w-full gap-2">
                        <button
                          className="flex-1 rounded-full border border-white/15 bg-black/50 py-2 text-xs font-black text-white transition hover:border-[#EE8005]"
                          onClick={() => addSimpleToCart(item, item.price, "Mediana")}
                          type="button"
                        >
                          Mediana · {formatBs(item.price)}
                        </button>
                        <button
                          className="flex-1 rounded-full bg-[#EE8005] py-2 text-xs font-black text-black transition hover:brightness-110"
                          onClick={() => addSimpleToCart(item, item.altPrice!.price, item.altPrice!.label)}
                          type="button"
                        >
                          Grande · {formatBs(item.altPrice.price)}
                        </button>
                      </div>
                    ) : (
                      <>
                        <span className="text-xl font-black tabular-nums text-white">{formatBs(item.price)}</span>
                        <button
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#EE8005] px-4 text-xs font-black uppercase text-black transition hover:brightness-110"
                          onClick={() => addSimpleToCart(item)}
                          type="button"
                        >
                          <Plus className="h-3.5 w-3.5 stroke-[3]" />
                          Agregar
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {/* 4. BEBIDAS, EXTRAS & POSTRES — with floating Brownie, Apple Pie & Bacon cutouts (SIN FONDO!) */}
        <div className="grid gap-8 lg:grid-cols-2">
          {/* Bebidas + Extras */}
          <div className="space-y-8">
            {showBebidas && filteredBebidas.length > 0 ? (
              <section className="space-y-4 rounded-[28px] border border-white/10 bg-[#151517]/80 p-5 backdrop-blur-md sm:p-6">
                <div>
                  <p className="text-xs font-black uppercase tracking-[0.18em] text-[#EE8005]">Bien frías</p>
                  <h2 className={cn(displayFontClass, "text-3xl font-black uppercase text-white sm:text-4xl")}>
                    BEBIDAS
                  </h2>
                </div>
                <div className="divide-y divide-white/10">
                  {filteredBebidas.map((item) => (
                    <div className="flex items-center justify-between gap-3 py-3.5 first:pt-1 last:pb-0" key={item.id}>
                      <div className="min-w-0">
                        <p className="text-sm font-black uppercase text-white">{item.name}</p>
                        {item.description ? <p className="text-xs text-white/60">{item.description}</p> : null}
                      </div>
                      <div className="flex shrink-0 items-center gap-2.5">
                        <span className="text-base font-black tabular-nums text-[#EE8005]">
                          {formatBs(item.price)}
                        </span>
                        <button
                          aria-label={`Agregar ${item.name}`}
                          className="grid h-9 w-9 place-items-center rounded-full bg-[#EE8005] text-black transition hover:brightness-110"
                          onClick={() => addSimpleToCart(item)}
                          type="button"
                        >
                          <Plus className="h-4 w-4 stroke-[3]" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            {showExtras && filteredExtras.length > 0 ? (
              <section className="relative overflow-hidden rounded-[28px] border border-white/10 bg-[#151517]/80 p-5 backdrop-blur-md sm:p-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-black uppercase tracking-[0.18em] text-[#EE8005]">
                      Súbele el nivel
                    </p>
                    <h2 className={cn(displayFontClass, "text-3xl font-black uppercase text-white sm:text-4xl")}>
                      EXTRAS Y TOPPINGS
                    </h2>
                  </div>
                  <Image
                    alt="Tocino crocante BARS"
                    className="-mr-3 -mt-3 h-16 w-16 object-contain drop-shadow-[0_12px_16px_rgba(0,0,0,0.8)]"
                    height={64}
                    src="/demo/bars/bacon-tomato-accent.webp"
                    width={64}
                  />
                </div>

                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {filteredExtras.map((extra) => (
                    <button
                      className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-black/45 px-3.5 py-2.5 text-left transition hover:border-[#EE8005]"
                      key={extra.id}
                      onClick={() => addExtraStandalone(extra)}
                      type="button"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-black uppercase text-white">
                          {extra.name}
                        </span>
                        {extra.detail ? (
                          <span className="block truncate text-[11px] text-white/55">{extra.detail}</span>
                        ) : null}
                      </span>
                      <span className="shrink-0 rounded-full bg-[#EE8005]/20 px-2.5 py-1 text-xs font-black text-[#EE8005]">
                        +{formatBs(extra.price)}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            ) : null}
          </div>

          {/* Postres with floating Brownie & Apple Pie cutouts (SIN FONDO!) */}
          {showPostres && filteredPostres.length > 0 ? (
            <section className="space-y-5">
              <div>
                <p className="text-xs font-black uppercase tracking-[0.18em] text-[#EE8005]">
                  Cierre dulce
                </p>
                <h2 className={cn(displayFontClass, "text-3xl font-black uppercase text-white sm:text-4xl")}>
                  POSTRES
                </h2>
              </div>

              <div className="grid gap-5">
                {filteredPostres.map((item) => (
                  <div
                    className="group relative flex flex-col items-center gap-4 rounded-[28px] border border-white/12 bg-[#161618]/85 p-5 backdrop-blur-md transition hover:border-[#EE8005]/50 sm:flex-row"
                    key={item.id}
                  >
                    {item.imageSrc ? (
                      <div className="relative h-36 w-36 shrink-0">
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-3 rounded-full bg-[#EE8005]/20 blur-2xl"
                        />
                        <Image
                          alt={item.name}
                          className="relative z-10 h-full w-full object-contain drop-shadow-[0_18px_22px_rgba(0,0,0,0.88)] transition duration-300 group-hover:scale-105"
                          fill
                          sizes="160px"
                          src={item.imageSrc}
                        />
                      </div>
                    ) : null}

                    <div className="flex flex-1 flex-col justify-between gap-3 text-center sm:text-left">
                      <div>
                        <h3 className={cn(displayFontClass, "text-3xl font-black uppercase text-[#EE8005]")}>
                          {item.name}
                        </h3>
                        {item.description ? (
                          <p className="mt-1 text-xs leading-relaxed text-white/75">{item.description}</p>
                        ) : null}
                      </div>

                      <div className="flex items-center justify-center gap-4 sm:justify-between">
                        <span className="text-2xl font-black tabular-nums text-white">{formatBs(item.price)}</span>
                        <button
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[#EE8005] px-5 text-xs font-black uppercase text-black transition hover:brightness-110"
                          onClick={() => addSimpleToCart(item)}
                          type="button"
                        >
                          <Plus className="h-4 w-4 stroke-[3]" />
                          Agregar
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
        </div>

        {/* Discrete Demo State Preview Bar — lets the owner test Normal vs Promo vs Closure aesthetics live */}
        {showScenarioPreview ? (
          <section className="rounded-2xl border border-white/10 bg-[#121214]/90 p-4 backdrop-blur-md">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[11px] font-black uppercase tracking-[0.14em] text-[#EE8005]">
                  Simulador de estados (vista previa)
                </p>
                <p className="text-xs text-white/65">
                  Prueba cómo se adapta el menú cuando activas promos o un aviso de cerrado temporal.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ["normal", "Sin promos"],
                    ["promo", "Con promo + anuncio"],
                    ["closure", "Cerrado temporal"],
                  ] as [PreviewScenario, string][]
                ).map(([key, label]) => (
                  <button
                    className={cn(
                      "rounded-full px-3 py-1.5 text-xs font-bold transition",
                      scenario === key
                        ? "bg-[#EE8005] text-black"
                        : "border border-white/15 bg-white/[0.05] text-white/75 hover:text-white",
                    )}
                    key={key}
                    onClick={() => {
                      setDismissedAnnouncementId(null);
                      setScenario(key);
                    }}
                    type="button"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </section>
        ) : null}
      </main>

      {/* FLOATING STICKY CART BAR */}
      {cartCount > 0 ? (
        <div className="fixed inset-x-0 bottom-4 z-40 px-4">
          <button
            className="mx-auto flex w-full max-w-xl items-center justify-between gap-3 rounded-full border border-[#EE8005]/40 bg-[#121214]/95 py-2.5 pl-4 pr-3 text-white shadow-[0_20px_50px_rgba(0,0,0,0.85)] backdrop-blur-xl transition hover:border-[#EE8005]"
            onClick={() => setCartOpen(true)}
            type="button"
          >
            <span className="flex items-center gap-3">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-[#EE8005] text-sm font-black text-black">
                {cartCount}
              </span>
              <span className="text-left">
                <span className="block text-xs font-black uppercase tracking-wider text-white">
                  Ver tu pedido
                </span>
                <span className="block text-[11px] text-white/60">BARS · Cochabamba</span>
              </span>
            </span>
            <span className="inline-flex items-center gap-2 rounded-full bg-[#EE8005] px-4 py-2 text-sm font-black tabular-nums text-black">
              {formatBs(cartTotal)}
              <ArrowRight className="h-4 w-4 stroke-[2.5]" />
            </span>
          </button>
        </div>
      ) : null}

      {/* ENTRY ANNOUNCEMENT / CLOSURE MODAL — Appears on entry with BARS styling & image support */}
      {showAnnouncementModal && activeAnnouncement ? (
        <div
          aria-modal="true"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          role="dialog"
        >
          <div
            className={cn(
              "relative w-full max-w-md overflow-hidden rounded-[30px] border bg-[#121214] text-white shadow-[0_28px_70px_rgba(0,0,0,0.9)]",
              activeAnnouncement.type === "closure" ? "border-amber-500/45" : "border-[#EE8005]/45",
            )}
          >
            <button
              aria-label="Cerrar anuncio"
              className="absolute right-3.5 top-3.5 z-20 grid h-9 w-9 place-items-center rounded-full bg-black/70 text-white ring-1 ring-white/20 transition hover:bg-[#EE8005] hover:text-black"
              onClick={() => setDismissedAnnouncementId(activeAnnouncement.id)}
              type="button"
            >
              <X className="h-4 w-4" />
            </button>

            {activeAnnouncement.imageUrl ? (
              <div className="relative flex h-52 w-full items-center justify-center overflow-hidden bg-[#0A0A0B]">
                <div
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute inset-6 rounded-full blur-3xl",
                    activeAnnouncement.type === "closure" ? "bg-amber-500/20" : "bg-[#EE8005]/30",
                  )}
                />
                <Image
                  alt={activeAnnouncement.title}
                  className={cn(
                    "relative z-10 h-full w-full",
                    activeAnnouncement.imageUrl.includes("portada")
                      ? "object-cover opacity-80"
                      : "p-4 object-contain drop-shadow-[0_20px_28px_rgba(0,0,0,0.9)]",
                  )}
                  fill
                  sizes="448px"
                  src={activeAnnouncement.imageUrl}
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#121214] to-transparent" />
              </div>
            ) : null}

            <div className="space-y-4 p-6 pt-4">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-black uppercase tracking-wider",
                    activeAnnouncement.type === "closure"
                      ? "bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/35"
                      : "bg-[#EE8005] text-black",
                  )}
                >
                  {activeAnnouncement.type === "closure" ? (
                    <AlertCircle className="h-3.5 w-3.5" />
                  ) : (
                    <Megaphone className="h-3.5 w-3.5" />
                  )}
                  {activeAnnouncement.type === "closure" ? "Aviso del local" : "Promo / Anuncio"}
                </span>
                {activeAnnouncement.scheduleLabel ? (
                  <span className="rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] font-bold text-white/75">
                    {activeAnnouncement.scheduleLabel}
                  </span>
                ) : null}
              </div>

              <div>
                <h3 className={cn(displayFontClass, "text-3xl font-black uppercase leading-none text-white sm:text-4xl")}>
                  {activeAnnouncement.title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-white/75">{activeAnnouncement.body}</p>
              </div>

              <div className="flex flex-col gap-2 pt-1">
                {activeAnnouncement.type === "announcement" && activePromos.length > 0 ? (
                  <a
                    className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#EE8005] px-5 text-sm font-black uppercase tracking-wide text-black shadow-[0_10px_28px_-8px_rgba(238,128,5,0.8)] transition hover:brightness-110"
                    href="#promos"
                    onClick={() => setDismissedAnnouncementId(activeAnnouncement.id)}
                  >
                    <Tag className="h-4 w-4 stroke-[2.5]" />
                    Ver promos ahora
                  </a>
                ) : null}

                <button
                  className={cn(
                    "flex min-h-11 w-full items-center justify-center rounded-full px-5 text-xs font-black uppercase tracking-wide transition",
                    activeAnnouncement.type === "closure"
                      ? "bg-[#EE8005] text-black hover:brightness-110"
                      : "border border-white/15 bg-white/[0.05] text-white/80 hover:border-white/30 hover:text-white",
                  )}
                  onClick={() => setDismissedAnnouncementId(activeAnnouncement.id)}
                  type="button"
                >
                  {activeAnnouncement.type === "closure" ? "Entendido, ver la carta" : "Seguir al menú"}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* PRODUCT CUSTOMIZATION MODAL — Yopido flow in 100% BARS Style + Floating Cutout Burger */}
      {burgerModal ? (
        <div
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-md sm:items-center sm:p-4"
          role="dialog"
        >
          <div className="relative flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-[32px] border border-white/15 bg-[#121214] text-white shadow-2xl sm:rounded-[32px]">
            <button
              aria-label="Cerrar personalización"
              className="absolute right-4 top-4 z-20 grid h-9 w-9 place-items-center rounded-full bg-black/70 text-white ring-1 ring-white/20 transition hover:bg-[#EE8005] hover:text-black"
              onClick={() => setBurgerModal(null)}
              type="button"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="overflow-y-auto p-5 pb-28 sm:p-6 sm:pb-28">
              {/* Floating Cutout Burger Hero inside Modal */}
              <div className="relative mx-auto flex h-44 w-full items-center justify-center">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute h-36 w-56 rounded-full bg-[#EE8005]/30 blur-3xl"
                />
                <Image
                  alt={burgerModal.burger.name}
                  className="relative z-10 h-full w-auto object-contain drop-shadow-[0_20px_28px_rgba(0,0,0,0.92)]"
                  height={220}
                  src={burgerModal.burger.imageSrc ?? "/demo/bars/hero-burger.webp"}
                  width={300}
                />
              </div>

              <div className="mt-2 text-center">
                <h3 className={cn(displayFontClass, "text-4xl font-black uppercase text-white")}>
                  {burgerModal.burger.name}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-white/70">
                  {burgerModal.burger.description}
                </p>
              </div>

              {/* 1. Size */}
              <div className="mt-6 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-white">
                    1. Elige el tamaño
                  </span>
                  <span className="rounded-full bg-[#EE8005]/20 px-2 py-0.5 text-[10px] font-black uppercase text-[#EE8005]">
                    Obligatorio
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {burgerModal.burger.sizes.map((s) => {
                    const selected = burgerModal.size === s.size;
                    return (
                      <button
                        className={cn(
                          "flex items-center gap-3 rounded-2xl border p-3 text-left transition",
                          selected
                            ? "border-[#EE8005] bg-[#EE8005]/15"
                            : "border-white/12 bg-white/[0.04] hover:border-white/30",
                        )}
                        key={s.size}
                        onClick={() => setBurgerModal((prev) => (prev ? { ...prev, size: s.size } : null))}
                        type="button"
                      >
                        <span
                          className={cn(
                            displayFontClass,
                            "grid h-9 w-9 shrink-0 place-items-center rounded-full text-xl font-black",
                            selected ? "bg-[#EE8005] text-black" : "bg-white/15 text-white",
                          )}
                        >
                          {s.size}
                        </span>
                        <span>
                          <span className="block text-xs font-black uppercase text-white">
                            Tamaño {s.size}
                          </span>
                          <span className="block text-[11px] text-white/65">{s.grams}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Mode (Solo / +Papas / EN COMBO) */}
              {(() => {
                const activePricing =
                  burgerModal.burger.sizes.find((s) => s.size === burgerModal.size) ??
                  burgerModal.burger.sizes[0];
                return (
                  <div className="mt-5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black uppercase tracking-wider text-white">
                        2. ¿Cómo la quieres?
                      </span>
                      <span className="rounded-full bg-[#EE8005]/20 px-2 py-0.5 text-[10px] font-black uppercase text-[#EE8005]">
                        Obligatorio
                      </span>
                    </div>
                    <div className="grid gap-2">
                      {(["solo", "papas", "combo"] as BurgerModeKey[]).map((modeKey) => {
                        const selected = burgerModal.mode === modeKey;
                        const isCombo = modeKey === "combo";
                        return (
                          <button
                            className={cn(
                              "flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition",
                              selected
                                ? isCombo
                                  ? "border-[#EE8005] bg-[#EE8005] text-black"
                                  : "border-[#EE8005] bg-[#EE8005]/15 text-white"
                                : "border-white/12 bg-white/[0.04] text-white hover:border-white/30",
                            )}
                            key={modeKey}
                            onClick={() => setBurgerModal((prev) => (prev ? { ...prev, mode: modeKey } : null))}
                            type="button"
                          >
                            <span>
                              <span className="block text-sm font-black uppercase">
                                {MODE_LABELS[modeKey].full}
                              </span>
                              <span
                                className={cn(
                                  "block text-[11px]",
                                  selected && isCombo ? "text-black/75 font-semibold" : "text-white/60",
                                )}
                              >
                                {MODE_LABELS[modeKey].helper}
                              </span>
                            </span>
                            <span className="text-base font-black tabular-nums">
                              {formatBs(activePricing[modeKey])}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* 3. Extras & Toppings */}
              <div className="mt-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-white">
                    3. Extras y toppings
                  </span>
                  <span className="text-[11px] font-semibold text-white/50">Opcional</span>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {BARS_EXTRAS.map((extra) => {
                    const checked = burgerModal.extras.includes(extra.id);
                    return (
                      <button
                        className={cn(
                          "flex items-center justify-between gap-2 rounded-2xl border px-3 py-2.5 text-left transition",
                          checked
                            ? "border-[#EE8005] bg-[#EE8005]/15"
                            : "border-white/10 bg-white/[0.03] hover:border-white/25",
                        )}
                        key={extra.id}
                        onClick={() =>
                          setBurgerModal((prev) => {
                            if (!prev) return null;
                            const exists = prev.extras.includes(extra.id);
                            return {
                              ...prev,
                              extras: exists
                                ? prev.extras.filter((id) => id !== extra.id)
                                : [...prev.extras, extra.id],
                            };
                          })
                        }
                        type="button"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span
                            className={cn(
                              "grid h-5 w-5 shrink-0 place-items-center rounded-md border",
                              checked
                                ? "border-[#EE8005] bg-[#EE8005] text-black"
                                : "border-white/25 bg-transparent",
                            )}
                          >
                            {checked ? <Check className="h-3.5 w-3.5 stroke-[3]" /> : null}
                          </span>
                          <span className="truncate text-xs font-bold text-white">
                            {extra.name.replace("TOPPING: ", "")}
                          </span>
                        </span>
                        <span className="shrink-0 text-xs font-black text-[#EE8005]">
                          +{formatBs(extra.price)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Notes */}
              <div className="mt-5 space-y-2">
                <label className="block text-xs font-black uppercase tracking-wider text-white" htmlFor="bars-notes">
                  Notas para cocina
                </label>
                <input
                  className="h-11 w-full rounded-2xl border border-white/15 bg-white/[0.05] px-3.5 text-xs text-white placeholder:text-white/40 outline-none focus:border-[#EE8005]"
                  id="bars-notes"
                  onChange={(event) =>
                    setBurgerModal((prev) => (prev ? { ...prev, notes: event.target.value } : null))
                  }
                  placeholder="Ej. Sin pepinillos, carne bien cocida…"
                  value={burgerModal.notes}
                />
              </div>
            </div>

            {/* Sticky Modal Footer */}
            {(() => {
              const activePricing =
                burgerModal.burger.sizes.find((s) => s.size === burgerModal.size) ??
                burgerModal.burger.sizes[0];
              const extrasSum = BARS_EXTRAS.filter((e) => burgerModal.extras.includes(e.id)).reduce(
                (acc, e) => acc + e.price,
                0,
              );
              const lineTotal = (activePricing[burgerModal.mode] + extrasSum) * burgerModal.quantity;
              return (
                <div className="absolute inset-x-0 bottom-0 flex items-center gap-3 border-t border-white/12 bg-[#121214]/95 p-4 backdrop-blur-xl">
                  <div className="flex items-center gap-2 rounded-full border border-white/15 bg-black/60 p-1">
                    <button
                      aria-label="Restar"
                      className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20"
                      onClick={() =>
                        setBurgerModal((prev) =>
                          prev ? { ...prev, quantity: Math.max(1, prev.quantity - 1) } : null,
                        )
                      }
                      type="button"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="min-w-6 text-center text-sm font-black tabular-nums">
                      {burgerModal.quantity}
                    </span>
                    <button
                      aria-label="Sumar"
                      className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20"
                      onClick={() =>
                        setBurgerModal((prev) => (prev ? { ...prev, quantity: prev.quantity + 1 } : null))
                      }
                      type="button"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>

                  <button
                    className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-[#EE8005] px-5 text-sm font-black uppercase tracking-wide text-black shadow-[0_10px_28px_-8px_rgba(238,128,5,0.8)] transition hover:brightness-110"
                    onClick={commitBurgerModal}
                    type="button"
                  >
                    Agregar · {formatBs(lineTotal)}
                  </button>
                </div>
              );
            })()}
          </div>
        </div>
      ) : null}

      {/* CART & CHECKOUT DRAWER — Yopido flow in 100% BARS Style */}
      {cartOpen ? (
        <div
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-end justify-end bg-black/80 backdrop-blur-md sm:items-stretch"
          role="dialog"
        >
          <div className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[32px] border-l border-white/12 bg-[#111113] text-white shadow-2xl sm:max-h-none sm:rounded-none">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <div>
                <p className="text-[11px] font-black uppercase tracking-[0.16em] text-[#EE8005]">
                  Tu pedido en BARS
                </p>
                <h3 className={cn(displayFontClass, "text-3xl font-black uppercase leading-none text-white")}>
                  CHECKOUT RÁPIDO
                </h3>
              </div>
              <button
                aria-label="Cerrar carrito"
                className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-white hover:bg-[#EE8005] hover:text-black"
                onClick={() => setCartOpen(false)}
                type="button"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              {/* Fulfillment Mode */}
              <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-black/60 p-1 ring-1 ring-white/10">
                {(
                  [
                    ["mesa", "En mesa QR"],
                    ["delivery", "Delivery"],
                    ["recojo", "Recojo"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    className={cn(
                      "rounded-xl py-2 text-xs font-black uppercase transition",
                      fulfillment === key ? "bg-[#EE8005] text-black" : "text-white/65 hover:text-white",
                    )}
                    key={key}
                    onClick={() => setFulfillment(key)}
                    type="button"
                  >
                    {label}
                  </button>
                ))}
              </div>

              {cart.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/15 py-10 text-center">
                  <p className="text-sm font-bold text-white/75">Tu pedido está vacío</p>
                  <p className="mt-1 text-xs text-white/50">Agrega una burger o fries desde la carta.</p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {cart.map((line) => (
                    <div
                      className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-3"
                      key={line.uid}
                    >
                      {line.imageSrc ? (
                        <div className="relative h-12 w-12 shrink-0">
                          <Image alt={line.title} className="object-contain" fill sizes="48px" src={line.imageSrc} />
                        </div>
                      ) : null}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-black uppercase text-white">{line.title}</p>
                        <p className="line-clamp-2 text-[11px] text-white/60">{line.subtitle}</p>
                        <p className="mt-1 text-xs font-black text-[#EE8005]">
                          {formatBs(line.unitPrice * line.quantity)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          aria-label="Quitar"
                          className="grid h-7 w-7 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20"
                          onClick={() => updateCartQty(line.uid, -1)}
                          type="button"
                        >
                          {line.quantity === 1 ? <Trash2 className="h-3.5 w-3.5" /> : <Minus className="h-3.5 w-3.5" />}
                        </button>
                        <span className="min-w-4 text-center text-xs font-black tabular-nums">
                          {line.quantity}
                        </span>
                        <button
                          aria-label="Sumar"
                          className="grid h-7 w-7 place-items-center rounded-full bg-[#EE8005] text-black"
                          onClick={() => updateCartQty(line.uid, 1)}
                          type="button"
                        >
                          <Plus className="h-3.5 w-3.5 stroke-[3]" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Quick Upsell */}
              <div className="space-y-2 rounded-2xl border border-[#EE8005]/25 bg-[#EE8005]/10 p-3.5">
                <p className="text-[11px] font-black uppercase tracking-wider text-[#EE8005]">
                  ¿Sumas algo más?
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    className="rounded-full bg-black/70 px-3 py-1.5 text-xs font-bold text-white ring-1 ring-white/15 hover:ring-[#EE8005]"
                    onClick={() => addSimpleToCart(BARS_BEBIDAS[1])}
                    type="button"
                  >
                    + Huari · Bs 15
                  </button>
                  <button
                    className="rounded-full bg-black/70 px-3 py-1.5 text-xs font-bold text-white ring-1 ring-white/15 hover:ring-[#EE8005]"
                    onClick={() => addSimpleToCart(BARS_POSTRES[0])}
                    type="button"
                  >
                    + Brownie · Bs 19
                  </button>
                </div>
              </div>

              {/* Payment Method */}
              <div className="space-y-2">
                <p className="text-xs font-black uppercase tracking-wider text-white/80">Método de pago</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    className={cn(
                      "flex items-center gap-2 rounded-2xl border px-3.5 py-3 text-xs font-black transition",
                      paymentMethod === "qr"
                        ? "border-[#EE8005] bg-[#EE8005]/15 text-white"
                        : "border-white/12 bg-white/[0.04] text-white/70",
                    )}
                    onClick={() => setPaymentMethod("qr")}
                    type="button"
                  >
                    <QrCode className="h-4 w-4 text-[#EE8005]" />
                    QR Bancario
                  </button>
                  <button
                    className={cn(
                      "flex items-center gap-2 rounded-2xl border px-3.5 py-3 text-xs font-black transition",
                      paymentMethod === "efectivo"
                        ? "border-[#EE8005] bg-[#EE8005]/15 text-white"
                        : "border-white/12 bg-white/[0.04] text-white/70",
                    )}
                    onClick={() => setPaymentMethod("efectivo")}
                    type="button"
                  >
                    <Wallet className="h-4 w-4 text-[#EE8005]" />
                    Efectivo
                  </button>
                </div>
              </div>

              {orderConfirmed ? (
                <div className="rounded-2xl border border-emerald-400/35 bg-emerald-500/15 p-3.5 text-xs font-semibold text-emerald-200">
                  Vista previa lista: al activar el local BARS en Supabase, este botón dispara el checkout real de Yopido ({fulfillment} · {paymentMethod === "qr" ? "QR Bancario" : "Efectivo"}).
                </div>
              ) : null}
            </div>

            <div className="border-t border-white/10 bg-[#0D0D0F] p-5">
              <div className="mb-3 flex items-center justify-between text-sm">
                <span className="font-bold text-white/70">Total estimado</span>
                <span className="text-2xl font-black tabular-nums text-white">{formatBs(cartTotal)}</span>
              </div>
              <button
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#EE8005] px-6 text-sm font-black uppercase tracking-wide text-black shadow-[0_10px_28px_-8px_rgba(238,128,5,0.8)] transition hover:brightness-110 disabled:opacity-40"
                disabled={cart.length === 0}
                onClick={() => setOrderConfirmed(true)}
                type="button"
              >
                <MapPin className="h-4 w-4 stroke-[2.5]" />
                Confirmar pedido · {formatBs(cartTotal)}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
