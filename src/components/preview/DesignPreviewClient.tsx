"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ChefHat,
  Clock,
  CreditCard,
  Flame,
  LayoutDashboard,
  MapPin,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Store,
  TrendingUp,
  Utensils,
} from "lucide-react";
import { useMemo, useState } from "react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { OwnerDashboard } from "@/components/owner/OwnerDashboard";
import { OrderStatusBadge } from "@/components/orders/OrderStatusBadge";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DataTable } from "@/components/ui/DataTable";
import { StatCard } from "@/components/ui/StatCard";
import type { OwnerDashboardData } from "@/lib/services/owner-dashboard.service";
import { cn } from "@/lib/utils/cn";
import { formatMoney } from "@/lib/utils/money";
import type { OrderStatus } from "@/types/order.types";

type PreviewTab = "marketplace" | "storefront" | "owner" | "operations";

type DemoProduct = {
  id: string;
  name: string;
  category: "Pizzas" | "Bocados" | "Cafetería" | "Bebidas";
  description: string;
  price: number;
  compareAtPrice?: number;
  imageUrl: string;
  isTop?: boolean;
  ordersCount: number;
};

const demoProducts: DemoProduct[] = [
  {
    id: "p1",
    name: "Pizza Jamón y Champiñones",
    category: "Pizzas",
    description: "Masa artesanal fermentada 24h, mozzarella fresca, jamón ahumado y champiñones salteados.",
    price: 68,
    imageUrl: "/demo/brasa/jamon-champinones.webp",
    isTop: true,
    ordersCount: 142,
  },
  {
    id: "p2",
    name: "Alitas a la Brasa (8 uds)",
    category: "Bocados",
    description: "Crujientes al horno con glaseado BBQ ahumado o miel mostaza y papas rústicas.",
    price: 44,
    compareAtPrice: 52,
    imageUrl: "/demo/brasa/alitas.webp",
    isTop: true,
    ordersCount: 118,
  },
  {
    id: "p3",
    name: "Hamburguesa Clásica",
    category: "Bocados",
    description: "Doble carne a la parrilla, queso cheddar fundido, pepinillos y pan brioche tostado.",
    price: 42,
    imageUrl: "/demo/brasa/hamburguesa.webp",
    isTop: true,
    ordersCount: 96,
  },
  {
    id: "p4",
    name: "Pizza Hawaiana Especial",
    category: "Pizzas",
    description: "Salsa de tomate italiano, mozzarella, jamón seleccionado y piña caramelizada al horno.",
    price: 64,
    imageUrl: "/demo/brasa/hawaiana.webp",
    ordersCount: 84,
  },
  {
    id: "p5",
    name: "Salchipapa de la Casa",
    category: "Bocados",
    description: "Papas crocantes doble fritura, salchicha artesanal y trío de salsas caseras.",
    price: 32,
    imageUrl: "/demo/brasa/salchipapa.webp",
    ordersCount: 79,
  },
  {
    id: "p6",
    name: "Cappuccino Doble",
    category: "Cafetería",
    description: "Espresso doble de grano Yungas tueste medio con leche vaporizada cremosa.",
    price: 18,
    imageUrl: "/demo/brasa/cappuccino.webp",
    ordersCount: 73,
  },
  {
    id: "p7",
    name: "Latte Vainilla",
    category: "Cafetería",
    description: "Shot de espresso balanceado, leche sedosa y toque natural de vainilla.",
    price: 20,
    imageUrl: "/demo/brasa/latte.webp",
    ordersCount: 51,
  },
  {
    id: "p8",
    name: "Coca-Cola 2L",
    category: "Bebidas",
    description: "Bien fría, ideal para compartir en mesa o en casa.",
    price: 16,
    imageUrl: "/demo/brasa/cola.webp",
    ordersCount: 164,
  },
];

const demoStores = [
  {
    id: "s1",
    name: "La Brasa Circular — Norte",
    city: "Cochabamba",
    rubro: "Restaurantes",
    distance: "0,8 km",
    eta: "20–30 min",
    bannerUrl: "/demo/brasa/horno.webp",
    logoUrl: "/demo/brasa/sello.webp",
    categories: ["Pizzas", "Bocados", "Café"],
    visits7d: 642,
    orders30d: 318,
    popular: "Jamón y Champiñones, Alitas BBQ",
  },
  {
    id: "s2",
    name: "La Brasa — Terraza Centro",
    city: "Cochabamba",
    rubro: "Restaurantes",
    distance: "1,4 km",
    eta: "25–35 min",
    bannerUrl: "/demo/brasa/terraza.webp",
    logoUrl: "/demo/brasa/sello.webp",
    categories: ["Pizzas", "Hamburguesas", "Bebidas"],
    visits7d: 488,
    orders30d: 244,
    popular: "Hamburguesa Clásica, Hawaiana",
  },
  {
    id: "s3",
    name: "Barra Café & Horno",
    city: "Cochabamba",
    rubro: "Cafeterías",
    distance: "2,1 km",
    eta: "15–20 min",
    bannerUrl: "/demo/brasa/cappuccino.webp",
    logoUrl: "/demo/brasa/latte.webp",
    categories: ["Cafetería", "Bocados", "Desayunos"],
    visits7d: 356,
    orders30d: 180,
    popular: "Cappuccino Doble, Latte Vainilla",
  },
];

const demoOwnerData: OwnerDashboardData = {
  capacity: {
    used: 3,
    limit: 5,
    planName: "Plan Full Multi-Sucursal",
    primaryPriceMonthly: 299,
    additionalPriceMonthly: 199,
    monthlyTotal: 697,
  },
  totals: {
    orders30d: 742,
    revenue30d: 48920,
    activeOrders: 14,
    inventoryAlerts: 3,
    averageTicket: formatMoney(65.93),
  },
  analytics: {
    dailySales: [
      { date: "2026-11-26", label: "Lun", orders: 24, revenue: 5120 },
      { date: "2026-11-27", label: "Mar", orders: 29, revenue: 6040 },
      { date: "2026-11-28", label: "Mié", orders: 26, revenue: 5490 },
      { date: "2026-11-29", label: "Jue", orders: 34, revenue: 7210 },
      { date: "2026-11-30", label: "Vie", orders: 41, revenue: 8340 },
      { date: "2026-12-01", label: "Sáb", orders: 48, revenue: 9420 },
      { date: "2026-12-02", label: "Dom", orders: 37, revenue: 7300 },
    ],
    branchRevenueShare: [
      { branchName: "La Brasa — Norte", orders: 318, percentage: 49, revenue: 24180 },
      { branchName: "La Brasa — Terraza", orders: 244, percentage: 34, revenue: 16410 },
      { branchName: "Barra Café & Horno", orders: 180, percentage: 17, revenue: 8330 },
    ],
  },
  performance: {
    topProducts: [
      { productName: "Pizza Jamón y Champiñones", branchName: "La Brasa — Norte", quantity: 142, revenue: 9656 },
      { productName: "Alitas a la Brasa (8 uds)", branchName: "La Brasa — Norte", quantity: 118, revenue: 5192 },
      { productName: "Hamburguesa Clásica", branchName: "La Brasa — Terraza", quantity: 96, revenue: 4032 },
      { productName: "Cappuccino Doble", branchName: "Barra Café & Horno", quantity: 73, revenue: 1314 },
    ],
    lowProducts: [
      { productName: "Agua saborizada", branchName: "La Brasa — Terraza", quantity: 8, revenue: 96 },
      { productName: "Café americano", branchName: "La Brasa — Norte", quantity: 11, revenue: 165 },
      { productName: "Sprite 2L", branchName: "Barra Café & Horno", quantity: 14, revenue: 224 },
    ],
  },
  summaries: [
    {
      membership: {
        restaurantId: "demo-1",
        role: "restaurant_admin",
        restaurant: { id: "demo-1", name: "La Brasa Circular — Norte", slug: "la-brasa-norte", city: "Cochabamba", status: "active" },
      },
      orders30d: 318,
      paidOrders30d: 312,
      ordersToday: 38,
      activeOrders: 8,
      revenue30d: 24180,
      openCashSession: true,
      lowStockItems: 2,
      expiringLots: 1,
    },
    {
      membership: {
        restaurantId: "demo-2",
        role: "restaurant_admin",
        restaurant: { id: "demo-2", name: "La Brasa — Terraza Centro", slug: "la-brasa-terraza", city: "Cochabamba", status: "active" },
      },
      orders30d: 244,
      paidOrders30d: 239,
      ordersToday: 21,
      activeOrders: 4,
      revenue30d: 16410,
      openCashSession: true,
      lowStockItems: 1,
      expiringLots: 0,
    },
    {
      membership: {
        restaurantId: "demo-3",
        role: "restaurant_admin",
        restaurant: { id: "demo-3", name: "Barra Café & Horno", slug: "barra-cafe-horno", city: "Cochabamba", status: "active" },
      },
      orders30d: 180,
      paidOrders30d: 178,
      ordersToday: 12,
      activeOrders: 2,
      revenue30d: 8330,
      openCashSession: false,
      lastClosedCashAt: "2026-12-01T22:30:00Z",
      lowStockItems: 0,
      expiringLots: 0,
    },
  ],
  executive: {
    sales: {
      bestDayLabel: "Sáb",
      previous30dRevenue: 41310,
      revenue30d: 48920,
      revenue7d: 14890,
      revenueDeltaPercent: 18,
      revenueToday: 2340,
    },
    orders: {
      activeOrders: 14,
      cancellationRate: 2.1,
      cancelled30d: 16,
      total30d: 742,
      channels: [
        { label: "Delivery directo", count: 326, percentage: 44 },
        { label: "Mesa con QR", count: 208, percentage: 28 },
        { label: "Caja / POS", count: 134, percentage: 18 },
        { label: "Recojo en local", count: 74, percentage: 10 },
      ],
    },
    profitability: {
      estimatedCost30d: 18100,
      estimatedGrossProfit30d: 30820,
      estimatedMarginPercent: 63,
      configuredProductSales: 710,
      unconfiguredProductSales: 0,
    },
    inventory: {
      lowStockItems: 3,
      expiringLots: 1,
    },
    branches: {
      bestBranchName: "La Brasa — Norte",
      attentionBranchName: "Barra Café & Horno",
    },
    customers: {
      uniqueCustomers30d: 412,
      repeatCustomers30d: 168,
      topCustomerName: "Camila Mendoza",
      topCustomerOrders: 9,
    },
    cash: {
      openSessions: 2,
      branchesWithoutRecentClose: 0,
    },
    alerts: [
      { title: "Mozzarella bajo mínimo", detail: "Quedan 1,2 kg en La Brasa — Norte (mínimo configurado: 5 kg).", tone: "warning" },
      { title: "Lote de crema vence en 2 días", detail: "Revisar lote #L-209 en Barra Café & Horno.", tone: "warning" },
    ],
    recommendations: [
      { title: "Promocionar combos de martes", detail: "Martes tiene 32% menos tickets que viernes; un combo 2×1 puede equilibrar demanda.", tone: "info" },
      { title: "Impulsar QR en mesa", detail: "Los pagos por QR reducen el tiempo de cierre de mesa en 4 minutos promedio.", tone: "success" },
    ],
  },
};

type DemoKdsTicket = {
  id: string;
  orderNumber: string;
  channel: string;
  minutes: number;
  urgent?: boolean;
  status: OrderStatus;
  items: string[];
};

const initialKdsTickets: DemoKdsTicket[] = [
  {
    id: "k1",
    orderNumber: "#YP-4092",
    channel: "Mesa 04",
    minutes: 14,
    urgent: true,
    status: "preparing",
    items: ["1× Pizza Jamón y Champiñones (sin orégano)", "2× Cappuccino Doble"],
  },
  {
    id: "k2",
    orderNumber: "#YP-4093",
    channel: "Delivery · Norte",
    minutes: 5,
    status: "accepted",
    items: ["2× Hamburguesa Clásica", "1× Alitas a la Brasa (BBQ)", "1× Coca-Cola 2L"],
  },
  {
    id: "k3",
    orderNumber: "#YP-4091",
    channel: "Recojo en local",
    minutes: 2,
    status: "ready",
    items: ["1× Pizza Hawaiana Especial", "1× Salchipapa de la Casa"],
  },
];

export function DesignPreviewClient() {
  const [activeTab, setActiveTab] = useState<PreviewTab>("marketplace");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedRubro, setSelectedRubro] = useState<string>("Todos");
  const [selectedCategory, setSelectedCategory] = useState<string>("Todos");
  const [deliveryMode, setDeliveryMode] = useState<"delivery" | "pickup">("delivery");
  const [paymentMode, setPaymentMode] = useState<"qr" | "cash">("qr");
  const [cart, setCart] = useState<Array<{ product: DemoProduct; qty: number }>>([
    { product: demoProducts[0], qty: 1 },
    { product: demoProducts[1], qty: 1 },
  ]);
  const [kdsTickets, setKdsTickets] = useState<DemoKdsTicket[]>(initialKdsTickets);

  const filteredStores = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return demoStores.filter((store) => {
      const matchesRubro = selectedRubro === "Todos" || store.rubro === selectedRubro;
      const matchesQ = !q || `${store.name} ${store.categories.join(" ")} ${store.popular}`.toLowerCase().includes(q);
      return matchesRubro && matchesQ;
    });
  }, [searchTerm, selectedRubro]);

  const filteredProducts = useMemo(() => {
    return demoProducts.filter((product) => selectedCategory === "Todos" || product.category === selectedCategory);
  }, [selectedCategory]);

  const cartSubtotal = cart.reduce((sum, entry) => sum + entry.product.price * entry.qty, 0);
  const deliveryFee = deliveryMode === "delivery" ? 8 : 0;
  const cartTotal = cartSubtotal + deliveryFee;
  const cartCount = cart.reduce((sum, entry) => sum + entry.qty, 0);

  function addToCart(product: DemoProduct) {
    setCart((current) => {
      const existing = current.find((entry) => entry.product.id === product.id);
      if (existing) {
        return current.map((entry) => (entry.product.id === product.id ? { ...entry, qty: entry.qty + 1 } : entry));
      }
      return [...current, { product, qty: 1 }];
    });
  }

  function updateCartQty(productId: string, delta: number) {
    setCart((current) =>
      current
        .map((entry) => (entry.product.id === productId ? { ...entry, qty: entry.qty + delta } : entry))
        .filter((entry) => entry.qty > 0),
    );
  }

  function advanceTicket(id: string) {
    setKdsTickets((current) =>
      current.map((ticket) => {
        if (ticket.id !== id) return ticket;
        const nextStatus: OrderStatus =
          ticket.status === "accepted" ? "preparing" : ticket.status === "preparing" ? "ready" : "delivered";
        return { ...ticket, status: nextStatus, urgent: false };
      }),
    );
  }

  return (
    <div className="min-h-dvh bg-[var(--color-surface)] text-[var(--text)]">
      {/* Preview Mode Switcher Bar */}
      <div className="sticky top-0 z-50 border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link className="flex items-center gap-2" href="/">
              <BrandLogo className="h-6 w-auto" variant="light" />
            </Link>
            <Badge dot tone="lime">
              Rama: redesign/premium-saas-ui
            </Badge>
          </div>

          <nav aria-label="Vistas del rediseño" className="flex items-center gap-1 overflow-x-auto">
            {[
              { id: "marketplace" as const, label: "Marketplace", icon: Store },
              { id: "storefront" as const, label: "Tienda & Checkout", icon: ShoppingBag },
              { id: "owner" as const, label: "Dashboard Dueño", icon: LayoutDashboard },
              { id: "operations" as const, label: "POS & Cocina KDS", icon: ChefHat },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 rounded-[var(--radius-control)] px-3 py-1.5 text-xs font-medium transition",
                    active
                      ? "bg-[var(--primary)] text-white"
                      : "text-[var(--color-secondary-text)] hover:bg-[var(--color-surface)] hover:text-[var(--text)]",
                  )}
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  type="button"
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <Link className={buttonClasses("secondary", "hidden sm:inline-flex", "sm")} href="/">
            Ver app real
          </Link>
        </div>
      </div>

      {/* ==================== TAB 1: MARKETPLACE WITH REAL DEMO ASSETS ==================== */}
      {activeTab === "marketplace" ? (
        <div className="public-brand-theme">
          <section className="relative overflow-hidden bg-[#0B1F36] px-4 pb-8 pt-6 text-white sm:px-6 lg:px-8 lg:pb-12">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_86%_8%,rgb(199_240_0_/_0.12)_0%,transparent_42%),radial-gradient(circle_at_12%_95%,rgb(39_87_127_/_0.32)_0%,transparent_48%)]"
            />
            <div className="relative mx-auto max-w-7xl">
              <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_380px] lg:items-center">
                <div className="space-y-4">
                  <div className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.06] px-3 py-1 text-xs font-medium text-white/85">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#C7F000]" />
                    Cochabamba · Pedidos directos sin intermediarios
                  </div>
                  <h1 className="max-w-2xl text-2xl font-semibold leading-[1.12] tracking-[-0.03em] text-white sm:text-3xl lg:text-[2.5rem]">
                    Pide en La Brasa Circular y más locales cercanos
                  </h1>
                  <p className="max-w-xl text-sm leading-relaxed text-white/75 sm:text-base">
                    Catálogos actualizados en vivo, pedidos directos a cocina y pago con QR Baneco o efectivo.
                  </p>

                  <div className="max-w-2xl rounded-[var(--radius-card)] border border-white/15 bg-white p-1.5 shadow-[var(--shadow-primary)]">
                    <div className="flex min-h-10 items-center gap-2.5 px-3 text-[var(--text)]">
                      <Search className="h-4 w-4 shrink-0 text-[var(--muted)]" />
                      <input
                        className="h-9 min-w-0 flex-1 bg-transparent text-sm font-medium outline-none placeholder:text-[var(--muted)]"
                        onChange={(event) => setSearchTerm(event.target.value)}
                        placeholder="Buscar locales o productos…"
                        type="text"
                        value={searchTerm}
                      />
                      <button
                        className="inline-flex h-9 shrink-0 items-center rounded-[var(--radius-control)] bg-[#12355B] px-3.5 text-xs font-medium text-white"
                        type="button"
                      >
                        Buscar
                      </button>
                    </div>
                  </div>

                  <div className="flex max-w-2xl items-center justify-between gap-3 rounded-[var(--radius-card)] border border-white/12 bg-white/[0.06] px-3.5 py-2.5 text-xs">
                    <span className="flex items-center gap-2 text-white/85">
                      <MapPin className="h-3.5 w-3.5 text-[#C7F000]" />
                      <span>
                        <strong className="font-medium text-white">Sucursal más cercana:</strong> La Brasa Circular — Norte (0,8 km)
                      </span>
                    </span>
                    <button
                      className="shrink-0 font-semibold text-[#C7F000] hover:underline"
                      onClick={() => setActiveTab("storefront")}
                      type="button"
                    >
                      Abrir menú →
                    </button>
                  </div>
                </div>

                {/* Featured Store Card */}
                <div
                  className="group cursor-pointer overflow-hidden rounded-[var(--radius-dialog)] border border-white/12 bg-white/[0.06] p-4 backdrop-blur-sm transition hover:border-white/22"
                  onClick={() => setActiveTab("storefront")}
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[var(--radius-card)] bg-[#12355B]">
                    <Image alt="La Brasa Circular" className="object-cover transition duration-500 group-hover:scale-[1.03]" fill sizes="380px" src="/demo/brasa/horno.webp" />
                    <span className="absolute inset-0 bg-[linear-gradient(180deg,rgb(11_31_54_/_0.05)_0%,rgb(11_31_54_/_0.65)_100%)]" />
                    <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-md bg-[#0B1F36]/85 px-2.5 py-1 text-xs font-medium text-[#C7F000]">
                      <Sparkles className="h-3.5 w-3.5" />
                      Destacado hoy
                    </span>
                  </div>
                  <div className="mt-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-base font-semibold text-white">La Brasa Circular</p>
                      <p className="truncate text-xs text-white/70">Pizzas a la piedra · Bocados · Café</p>
                    </div>
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#C7F000] text-[#0B1F36]">
                      <ArrowRight className="h-4 w-4" />
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <div className="mx-auto max-w-7xl space-y-9 px-4 py-8 sm:px-6 lg:px-8">
            {/* Rubros Filter Strip */}
            <section className="space-y-3">
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">Rubros</p>
                  <h2 className="mt-0.5 text-xl font-semibold tracking-[-0.02em] text-[var(--text)]">Explora por categoría</h2>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {["Todos", "Restaurantes", "Cafeterías"].map((rubro) => (
                  <button
                    className={cn(
                      "rounded-[var(--radius-control)] border px-3.5 py-2 text-xs font-medium transition",
                      selectedRubro === rubro
                        ? "border-[var(--primary)] bg-[var(--primary)] text-white"
                        : "border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--color-border-strong)]",
                    )}
                    key={rubro}
                    onClick={() => setSelectedRubro(rubro)}
                    type="button"
                  >
                    {rubro}
                  </button>
                ))}
              </div>
            </section>

            {/* Directory Cards */}
            <section className="space-y-4">
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">Directorio</p>
                  <h2 className="mt-0.5 text-xl font-semibold tracking-[-0.02em] text-[var(--text)]">Negocios disponibles ahora</h2>
                </div>
                <Badge tone="neutral">{filteredStores.length} activos</Badge>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredStores.map((store) => (
                  <article
                    className="group flex cursor-pointer flex-col overflow-hidden rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-card)] transition duration-150 hover:-translate-y-px hover:border-[var(--color-border-strong)] hover:shadow-[var(--shadow-elevated)]"
                    key={store.id}
                    onClick={() => setActiveTab("storefront")}
                  >
                    <div className="relative h-40 overflow-hidden bg-[#0B1F36]">
                      <Image alt={store.name} className="object-cover transition duration-300 group-hover:scale-[1.03]" fill sizes="(min-width:1024px) 33vw, 100vw" src={store.bannerUrl} />
                      <span className="absolute inset-0 bg-[linear-gradient(180deg,rgb(11_31_54_/_0.1)_0%,rgb(11_31_54_/_0.8)_100%)]" />
                      <div className="absolute inset-x-3 top-3 flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500/20 px-2 py-0.5 text-xs font-medium text-emerald-100 backdrop-blur-sm">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                          Abierto
                        </span>
                        <span className="rounded-md bg-black/45 px-2 py-0.5 text-xs font-medium tabular-nums text-white backdrop-blur-sm">{store.distance}</span>
                      </div>
                      <div className="absolute inset-x-3 bottom-3 flex items-center gap-2.5">
                        <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-white ring-1 ring-white/40">
                          <Image alt={store.name} className="object-cover" fill sizes="40px" src={store.logoUrl} />
                        </span>
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-semibold text-white">{store.name}</h3>
                          <p className="truncate text-xs text-white/75">
                            {store.city} · {store.eta}
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                      <div className="flex flex-wrap gap-1.5">
                        {store.categories.map((cat) => (
                          <span className="rounded-md border border-[var(--border)] bg-[var(--color-surface)] px-2 py-0.5 text-xs font-medium text-[var(--color-secondary-text)]" key={cat}>
                            {cat}
                          </span>
                        ))}
                      </div>
                      <div className="flex items-center justify-between border-t border-[var(--border)] pt-2.5 text-xs">
                        <span className="truncate text-[var(--muted)]">Popular: {store.popular}</span>
                        <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-[var(--primary)]">
                          Abrir <ArrowRight className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>

            {/* Rankings & Top Dishes */}
            <section className="grid gap-5 lg:grid-cols-2">
              <Card className="p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">Ranking</p>
                <h3 className="mt-0.5 text-lg font-semibold text-[var(--text)]">Más visitados</h3>
                <div className="mt-3 divide-y divide-[var(--border)]">
                  {demoStores.map((store, idx) => (
                    <div className="flex items-center justify-between gap-3 py-2.5" key={store.id}>
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-[var(--primary-light)] text-xs font-semibold tabular-nums text-[var(--primary)]">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[var(--text)]">{store.name}</p>
                          <p className="text-xs tabular-nums text-[var(--muted)]">{store.visits7d} visitas esta semana</p>
                        </div>
                      </div>
                      <TrendingUp className="h-4 w-4 shrink-0 text-[var(--color-success)]" />
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">Ranking</p>
                <h3 className="mt-0.5 text-lg font-semibold text-[var(--text)]">Más pedidos</h3>
                <div className="mt-3 divide-y divide-[var(--border)]">
                  {demoStores.map((store, idx) => (
                    <div className="flex items-center justify-between gap-3 py-2.5" key={store.id}>
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-[var(--primary-light)] text-xs font-semibold tabular-nums text-[var(--primary)]">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[var(--text)]">{store.name}</p>
                          <p className="text-xs tabular-nums text-[var(--muted)]">{store.orders30d} pedidos en 30 días</p>
                        </div>
                      </div>
                      <Flame className="h-4 w-4 shrink-0 text-[var(--color-warning)]" />
                    </div>
                  ))}
                </div>
              </Card>
            </section>

            {/* Popular Products */}
            <section className="space-y-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">Productos</p>
                <h2 className="mt-0.5 text-xl font-semibold tracking-[-0.02em] text-[var(--text)]">Productos más pedidos</h2>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {demoProducts.slice(0, 4).map((dish) => (
                  <Card
                    className="group cursor-pointer overflow-hidden p-0"
                    interactive
                    key={dish.id}
                    onClick={() => {
                      addToCart(dish);
                      setActiveTab("storefront");
                    }}
                  >
                    <div className="relative aspect-[4/3] bg-[var(--color-surface)]">
                      <Image alt={dish.name} className="object-cover transition duration-300 group-hover:scale-[1.03]" fill sizes="(min-width:1024px) 25vw, 50vw" src={dish.imageUrl} />
                      <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-md bg-[#0B1F36]/85 px-2 py-0.5 text-xs font-medium text-[#C7F000]">
                        <Flame className="h-3 w-3" />
                        <span className="tabular-nums">{dish.ordersCount}</span> pedidos
                      </span>
                    </div>
                    <div className="p-3.5">
                      <p className="text-xs text-[var(--muted)]">La Brasa Circular</p>
                      <h3 className="mt-0.5 truncate text-sm font-semibold text-[var(--text)]">{dish.name}</h3>
                      <div className="mt-3 flex items-center justify-between">
                        <span className="text-sm font-semibold tabular-nums text-[var(--primary)]">{formatMoney(dish.price)}</span>
                        <Badge tone="lime">Pedir</Badge>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </section>
          </div>
        </div>
      ) : null}

      {/* ==================== TAB 2: STOREFRONT & LIVE CHECKOUT ==================== */}
      {activeTab === "storefront" ? (
        <div className="public-brand-theme mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
            <div className="min-w-0 space-y-5">
              {/* Store Hero */}
              <div className="relative overflow-hidden rounded-[var(--radius-dialog)] bg-[#0B1F36] text-white">
                <div className="relative h-44 sm:h-52">
                  <Image alt="La Brasa Circular" className="object-cover opacity-55" fill sizes="900px" src="/demo/brasa/horno.webp" />
                  <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(11_31_54_/_0.2)_0%,rgb(11_31_54_/_0.92)_100%)]" />
                  <div className="absolute inset-x-5 bottom-5 flex items-end gap-3.5">
                    <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-white ring-2 ring-white/25">
                      <Image alt="Logo La Brasa" className="object-cover" fill sizes="56px" src="/demo/brasa/sello.webp" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/20 px-2 py-0.5 text-xs font-medium text-emerald-100">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                          Abierto ahora
                        </span>
                        <span className="text-xs text-white/75">20–30 min · QR Baneco</span>
                      </div>
                      <h1 className="mt-1.5 text-xl font-semibold tracking-[-0.025em] text-white sm:text-2xl">La Brasa Circular</h1>
                      <p className="text-xs text-white/75">Pizzería de barrio en Cochabamba · Pizzas familiares, bocados y café.</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Sticky Category Rail */}
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {["Todos", "Pizzas", "Bocados", "Cafetería", "Bebidas"].map((category) => (
                  <button
                    className={cn(
                      "shrink-0 rounded-[var(--radius-control)] border px-3.5 py-2 text-xs font-medium transition",
                      selectedCategory === category
                        ? "border-[var(--primary)] bg-[var(--primary)] text-white"
                        : "border-[var(--border)] bg-[var(--surface)] text-[var(--color-secondary-text)] hover:text-[var(--text)]",
                    )}
                    key={category}
                    onClick={() => setSelectedCategory(category)}
                    type="button"
                  >
                    {category}
                  </button>
                ))}
              </div>

              {/* Product Grid */}
              <div className="grid gap-3.5 sm:grid-cols-2">
                {filteredProducts.map((product) => {
                  const inCart = cart.find((entry) => entry.product.id === product.id);
                  return (
                    <Card className="flex gap-3.5 p-3.5" interactive key={product.id}>
                      <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-[var(--radius-control)] bg-[var(--color-surface)]">
                        <Image alt={product.name} className="object-cover" fill sizes="96px" src={product.imageUrl} />
                      </div>
                      <div className="flex min-w-0 flex-1 flex-col">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="line-clamp-1 text-sm font-semibold text-[var(--text)]">{product.name}</h3>
                          {product.isTop ? <Badge tone="lime">Top</Badge> : null}
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--muted)]">{product.description}</p>
                        <div className="mt-auto flex items-center justify-between gap-2 pt-2.5">
                          <span className="text-sm font-semibold tabular-nums text-[var(--text)]">
                            {formatMoney(product.price)}
                            {product.compareAtPrice ? (
                              <span className="ml-1.5 text-xs font-normal text-[var(--muted)] line-through">{formatMoney(product.compareAtPrice)}</span>
                            ) : null}
                          </span>
                          {inCart ? (
                            <div className="inline-flex items-center gap-1 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--color-surface)] p-0.5">
                              <button
                                className="grid h-7 w-7 place-items-center rounded-md bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--primary-light)]"
                                onClick={() => updateCartQty(product.id, -1)}
                                type="button"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="w-5 text-center text-xs font-semibold tabular-nums">{inCart.qty}</span>
                              <button
                                className="grid h-7 w-7 place-items-center rounded-md bg-[var(--primary)] text-white"
                                onClick={() => updateCartQty(product.id, 1)}
                                type="button"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <Button onClick={() => addToCart(product)} size="sm" type="button" variant="secondary">
                              <Plus className="h-3.5 w-3.5" />
                              Agregar
                            </Button>
                          )}
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </div>

            {/* Interactive Sticky Checkout Panel */}
            <aside className="h-fit lg:sticky lg:top-20">
              <Card className="overflow-hidden p-0">
                <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--color-surface)] px-4 py-3.5">
                  <div>
                    <p className="text-xs font-medium text-[var(--muted)]">Tu pedido en vivo</p>
                    <h2 className="text-sm font-semibold text-[var(--text)]">La Brasa Circular</h2>
                  </div>
                  <Badge tone="brand">{cartCount} ítems</Badge>
                </div>

                <div className="grid grid-cols-2 gap-1.5 border-b border-[var(--border)] p-3">
                  <button
                    className={cn(
                      "rounded-[var(--radius-control)] py-2 text-xs font-medium transition",
                      deliveryMode === "delivery" ? "bg-[var(--primary)] text-white" : "bg-[var(--color-surface)] text-[var(--muted)]",
                    )}
                    onClick={() => setDeliveryMode("delivery")}
                    type="button"
                  >
                    Delivery (Bs 8)
                  </button>
                  <button
                    className={cn(
                      "rounded-[var(--radius-control)] py-2 text-xs font-medium transition",
                      deliveryMode === "pickup" ? "bg-[var(--primary)] text-white" : "bg-[var(--color-surface)] text-[var(--muted)]",
                    )}
                    onClick={() => setDeliveryMode("pickup")}
                    type="button"
                  >
                    Recojo gratis
                  </button>
                </div>

                <div className="max-h-72 divide-y divide-[var(--border)] overflow-y-auto px-4">
                  {cart.length ? (
                    cart.map(({ product, qty }) => (
                      <div className="flex items-center justify-between gap-2 py-3 text-xs" key={product.id}>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[var(--text)]">{product.name}</p>
                          <p className="tabular-nums text-[var(--muted)]">{formatMoney(product.price * qty)}</p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            className="grid h-6 w-6 place-items-center rounded border border-[var(--border)] bg-[var(--surface)]"
                            onClick={() => updateCartQty(product.id, -1)}
                            type="button"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-4 text-center font-semibold tabular-nums">{qty}</span>
                          <button
                            className="grid h-6 w-6 place-items-center rounded border border-[var(--border)] bg-[var(--surface)]"
                            onClick={() => updateCartQty(product.id, 1)}
                            type="button"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="py-8 text-center text-xs text-[var(--muted)]">Agrega productos del menú para armar tu pedido.</div>
                  )}
                </div>

                <div className="space-y-3 border-t border-[var(--border)] bg-[var(--color-surface)] p-4">
                  <div className="grid grid-cols-2 gap-1.5 text-xs">
                    <button
                      className={cn(
                        "rounded-[var(--radius-control)] border py-2 font-medium transition",
                        paymentMode === "qr" ? "border-[var(--primary)] bg-[var(--primary-light)] text-[var(--primary)]" : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)]",
                      )}
                      onClick={() => setPaymentMode("qr")}
                      type="button"
                    >
                      QR Baneco
                    </button>
                    <button
                      className={cn(
                        "rounded-[var(--radius-control)] border py-2 font-medium transition",
                        paymentMode === "cash" ? "border-[var(--primary)] bg-[var(--primary-light)] text-[var(--primary)]" : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)]",
                      )}
                      onClick={() => setPaymentMode("cash")}
                      type="button"
                    >
                      Efectivo
                    </button>
                  </div>

                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between text-[var(--muted)]">
                      <span>Subtotal</span>
                      <span className="font-medium tabular-nums text-[var(--text)]">{formatMoney(cartSubtotal)}</span>
                    </div>
                    <div className="flex justify-between text-[var(--muted)]">
                      <span>Envío</span>
                      <span className="font-medium tabular-nums text-[var(--text)]">{deliveryFee ? formatMoney(deliveryFee) : "Gratis"}</span>
                    </div>
                    <div className="flex justify-between border-t border-[var(--border)] pt-2 text-sm font-semibold text-[var(--text)]">
                      <span>Total</span>
                      <span className="tabular-nums">{formatMoney(cartTotal)}</span>
                    </div>
                  </div>

                  <Button className="w-full" disabled={!cart.length} size="lg" type="button">
                    Continuar al pago ({paymentMode === "qr" ? "QR" : "Efectivo"})
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </Card>
            </aside>
          </div>
        </div>
      ) : null}

      {/* ==================== TAB 3: REAL REDESIGNED OWNER DASHBOARD ==================== */}
      {activeTab === "owner" ? (
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <OwnerDashboard data={demoOwnerData} email="dueno@labrasacircular.bo" />
        </div>
      ) : null}

      {/* ==================== TAB 4: POS & KITCHEN KDS ==================== */}
      {activeTab === "operations" ? (
        <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard detail="Turno #02 abierto 09:00" icon={<CreditCard className="h-4 w-4" />} label="Ventas de caja" value={formatMoney(2340)} />
            <StatCard detail="64% de las ventas" icon={<Utensils className="h-4 w-4" />} label="Liquidado por QR" value={formatMoney(1500)} />
            <StatCard detail="En preparación o cola" icon={<ChefHat className="h-4 w-4" />} label="Pedidos en cocina" value={String(kdsTickets.filter((t) => t.status !== "delivered").length)} />
            <StatCard detail="Meta SLA: 15 min" icon={<Clock className="h-4 w-4" />} label="Tiempo promedio" value="11 min" />
          </div>

          <section className="space-y-3">
            <div className="flex items-end justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">Cocina en vivo · KDS</p>
                <h2 className="mt-0.5 text-lg font-semibold text-[var(--text)]">Comandas activas</h2>
              </div>
              <Badge dot tone="success">
                Sincronizado en vivo
              </Badge>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {kdsTickets.map((ticket) => (
                <Card
                  className={cn(
                    "flex flex-col justify-between gap-4 border-l-4",
                    ticket.urgent
                      ? "border-l-[var(--color-warning)]"
                      : ticket.status === "ready"
                        ? "border-l-[var(--color-info)]"
                        : ticket.status === "delivered"
                          ? "border-l-[var(--border)] opacity-70"
                          : "border-l-[var(--color-success)]",
                  )}
                  key={ticket.id}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-mono text-sm font-semibold text-[var(--text)]">{ticket.orderNumber}</p>
                        <p className="text-xs text-[var(--muted)]">{ticket.channel}</p>
                      </div>
                      <OrderStatusBadge status={ticket.status} />
                    </div>
                    <ul className="mt-3 space-y-1.5 border-t border-[var(--border)] pt-3 text-sm text-[var(--text)]">
                      {ticket.items.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
                    <span className="text-xs font-medium tabular-nums text-[var(--muted)]">{ticket.minutes} min transcurridos</span>
                    {ticket.status !== "delivered" ? (
                      <Button onClick={() => advanceTicket(ticket.id)} size="sm" type="button">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {ticket.status === "accepted" ? "Preparar" : ticket.status === "preparing" ? "Marcar listo" : "Entregar"}
                      </Button>
                    ) : (
                      <Badge tone="neutral">Completado</Badge>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          </section>

          <section className="space-y-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">Caja</p>
              <h2 className="mt-0.5 text-lg font-semibold text-[var(--text)]">Últimos movimientos del turno</h2>
            </div>
            <DataTable
              headers={["Pedido", "Canal", "Método", "Estado", "Monto"]}
              rows={kdsTickets.map((ticket, idx) => {
                const amounts = [104, 144, 96];
                const isQr = idx !== 1;
                return [
                  <span className="font-mono font-semibold" key={ticket.id}>{ticket.orderNumber}</span>,
                  ticket.channel,
                  <Badge key={`m-${ticket.id}`} tone={isQr ? "lime" : "neutral"}>{isQr ? "QR Baneco" : "Efectivo"}</Badge>,
                  <OrderStatusBadge key={`s-${ticket.id}`} status={ticket.status} />,
                  <span className="font-semibold tabular-nums" key={`a-${ticket.id}`}>{formatMoney(amounts[idx] ?? 90)}</span>,
                ];
              })}
            />
          </section>
        </div>
      ) : null}
    </div>
  );
}
