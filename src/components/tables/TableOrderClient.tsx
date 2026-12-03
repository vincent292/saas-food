"use client";

import { CalendarClock, Plus, ShoppingCart } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { RecoverOrderNotice } from "@/components/orders/RecoverOrderNotice";
import { CallWaiterButton } from "./CallWaiterButton";
import { buttonClasses } from "@/components/ui/Button";
import { cn } from "@/lib/utils/cn";
import { defaultProductImage } from "@/lib/utils/default-images";
import { ProductOptionModal, PublicCheckoutSheet, PublicOrderPanel } from "@/components/public-menu/PublicRestaurantOrderClient";
import { BrasaMenu } from "@/components/public-menu/BrasaMenu";
import { brasaDisplay } from "@/components/public-menu/BrasaBrand";
import styles from "@/components/public-menu/BrasaMenu.module.css";
import { brasaThemeCookie, type BrasaTheme } from "@/lib/utils/brasa-demo";
import { DEFAULT_RESTAURANT_TIME_ZONE, getBusinessStatus } from "@/lib/utils/business-hours";
import { formatMoney } from "@/lib/utils/money";
import { productAvailabilityLabels } from "@/lib/utils/product-availability";
import { productImageFitStyle } from "@/lib/utils/product-image-fit";
import type { RestaurantTable } from "@/types/order.types";
import type { Category, Product, ProductConfiguration, ProductOption, ProductOptionGroup, ProductStockAvailability, ProductVariant } from "@/types/product.types";
import type { Restaurant, RestaurantSettings } from "@/types/restaurant.types";

type CartItem = {
  cartId: string;
  productId: string;
  variantId?: string;
  optionIds: string[];
  name: string;
  price: number;
  quantity: number;
  imageUrl: string;
  notes?: string;
};

type ProductConfigMap = Record<string, { variants: ProductVariant[]; optionGroups: ProductOptionGroup[] }>;


const defaultImage = defaultProductImage;

export function TableOrderClient({
  restaurant,
  table,
  tableAccessKey,
  categories,
  products,
  settings,
  configuration,
  orderError,
  bankQrAvailable,
  initialTheme,
  stockAvailability,
}: {
  restaurant: Restaurant;
  table: RestaurantTable;
  tableAccessKey: string;
  categories: Category[];
  products: Product[];
  settings: RestaurantSettings | null;
  configuration: ProductConfiguration;
  orderError?: string;
  bankQrAvailable: boolean;
  initialTheme?: BrasaTheme;
  stockAvailability: ProductStockAvailability[];
}) {
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(Boolean(orderError));
  const [theme, setTheme] = useState(initialTheme);
  const [productQuery, setProductQuery] = useState("");
  const businessStatus = useMemo(() => getBusinessStatus([], new Date(), DEFAULT_RESTAURANT_TIME_ZONE), []);
  const stockByProduct = useMemo(() => new Map(stockAvailability.map((item) => [item.productId, item])), [stockAvailability]);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [requiresInvoice, setRequiresInvoice] = useState(false);

  useEffect(() => {
    if (!theme) return;
    document.cookie = `${brasaThemeCookie}=${theme}; Max-Age=2592000; Path=/; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
  }, [theme]);

  const configByProduct = useMemo<ProductConfigMap>(() => {
    const map: ProductConfigMap = {};
    for (const product of products) {
      map[product.id] = {
        variants: configuration.variants.filter((variant) => variant.productId === product.id && variant.isActive),
        optionGroups: configuration.optionGroups
          .filter((group) => group.productId === product.id && group.isActive)
          .map((group) => ({ ...group, options: group.options.filter((option) => option.isActive) })),
      };
    }
    return map;
  }, [configuration.optionGroups, configuration.variants, products]);

  const filteredProducts = useMemo(() => {
    const query = productQuery.trim().toLocaleLowerCase("es");
    return products.filter((product) => (selectedCategory === "all" || product.categoryId === selectedCategory) &&
      (!query || `${product.name} ${product.description}`.toLocaleLowerCase("es").includes(query)));
  }, [products, selectedCategory, productQuery]);

  const cartQuantity = cart.reduce((total, item) => total + item.quantity, 0);
  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const orderNotes = `${table.name} (${table.code})${requiresInvoice ? " - Requiere factura" : ""}`;
  const cartJson = JSON.stringify(cart.map(({ productId, variantId, optionIds, name, price, quantity, notes }) => ({ productId, variantId, optionIds, name, price, quantity, notes })));

  function addConfiguredProduct(product: Product, variant: ProductVariant | null, selectedOptions: ProductOption[]) {
    const price = product.price + (variant?.priceDelta ?? 0) + selectedOptions.reduce((sum, option) => sum + option.priceDelta, 0);
    const detailParts = [variant?.name, ...selectedOptions.map((option) => option.name)].filter(Boolean);
    const notes = detailParts.length ? detailParts.join(" | ") : undefined;
    const name = variant ? `${product.name} - ${variant.name}` : product.name;
    const cartId = [product.id, variant?.id ?? "base", ...selectedOptions.map((option) => option.id).sort()].join(":");

    setCart((current) => {
      const existing = current.find((item) => item.cartId === cartId);
      if (existing) {
        return current.map((item) => (item.cartId === cartId ? { ...item, quantity: item.quantity + 1 } : item));
      }

      return [
        ...current,
        {
          cartId,
          productId: product.id,
          variantId: variant?.id,
          optionIds: selectedOptions.map((option) => option.id),
          name,
          price,
          quantity: 1,
          imageUrl: product.imageUrl || defaultImage,
          notes,
        },
      ];
    });
    setSelectedProduct(null);
  }

  function changeQuantity(cartId: string, delta: number | "remove") {
    setCart((current) => delta === "remove"
      ? current.filter((item) => item.cartId !== cartId)
      : current.map((item) => item.cartId === cartId ? { ...item, quantity: item.quantity + delta } : item).filter((item) => item.quantity > 0));
  }

  function switchTheme(next: BrasaTheme) {
    setTheme(next);
    const url = new URL(location.href);
    url.searchParams.set("estilo", next);
    history.replaceState(null, "", url);
  }

  const tableService = (
    <section className="mx-auto flex w-full max-w-[74rem] flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3">
      <div>
        <h2 className="text-lg font-bold">{table.name}</h2>
        <p className="text-sm text-[var(--muted)]">{bankQrAvailable ? "Pide desde tu mesa y paga con QR." : "Llama al mesero para hacer tu pedido."}</p>
      </div>
      <CallWaiterButton slug={restaurant.slug} code={tableAccessKey} />
    </section>
  );

  return (
    <main data-brasa-theme={theme} className={cn("min-h-screen text-[var(--text)]", theme ? [styles.menu, brasaDisplay.variable] : "bg-[var(--background)]")}>
      {theme ? (
        <>
          <div className="mx-auto max-w-[74rem] px-4"><RecoverOrderNotice restaurantId={restaurant.id} />{orderError ? <OrderErrorMessage error={orderError} /> : null}</div>
          <BrasaMenu
            theme={theme} onThemeChange={switchTheme} slug={restaurant.slug} name={restaurant.name} logo={restaurant.logoUrl}
            status={table.name} tableService={tableService} categories={categories} products={filteredProducts} stockByProduct={stockByProduct}
            category={selectedCategory} onCategoryChange={setSelectedCategory} query={productQuery} onQueryChange={setProductQuery}
            onProduct={setSelectedProduct} onCart={() => setDrawerOpen(true)} cartQuantity={cartQuantity} total={total}
          />
        </>
      ) : (
      <>
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)]/95 px-4 py-3 shadow-sm backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-2xl bg-[var(--primary)] text-sm font-black text-[var(--color-on-primary)]">
              {restaurant.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img alt={restaurant.name} className="h-full w-full object-cover" src={restaurant.logoUrl} />
              ) : (
                restaurant.name.slice(0, 2).toUpperCase()
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-black text-[var(--text)]">{restaurant.name}</p>
              <p className="truncate text-xs font-bold text-[var(--muted)]">Mesa {table.name.replace(/^mesa\s*/i, "")}</p>
            </div>
          </div>
          <button className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--primary-light)] text-[var(--primary)]" aria-label="Tu pedido" onClick={() => setDrawerOpen(true)} type="button">
            <ShoppingCart className="h-5 w-5" />
            {cartQuantity ? <span className="absolute -right-1 -top-1 grid h-5 w-5 place-items-center rounded-full bg-[var(--accent)] text-[10px] font-black text-[var(--primary-dark)]">{cartQuantity}</span> : null}
          </button>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 px-3 pb-28 pt-5 sm:px-6 lg:px-8 lg:pb-8 lg:pt-8">
        <section className="min-w-0">
          <div className="mb-4"><CallWaiterButton slug={restaurant.slug} code={tableAccessKey} /></div>
          <div className="mb-5 overflow-hidden rounded-[1.5rem] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-card)]">
            <div className="relative min-h-[11rem] p-5 sm:min-h-[14rem] sm:p-7">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img alt={restaurant.name} className="absolute inset-0 h-full w-full object-cover opacity-35" src={restaurant.bannerUrl || defaultImage} />
              <div className="relative max-w-2xl">
                <span className="inline-flex rounded-full bg-[var(--accent)] px-3 py-1 text-xs font-black text-[var(--primary-dark)]">Pedido en mesa</span>
                <h1 className="mt-4 text-4xl font-black leading-none tracking-normal text-[var(--text)] sm:text-6xl">Mesa {table.name.replace(/^mesa\s*/i, "")}</h1>
                <p className="mt-3 max-w-[18rem] text-sm font-bold leading-6 text-[var(--muted)] sm:max-w-2xl sm:text-base">Elige tus productos y paga con QR bancario. Tu pedido entra a cocina solo después de confirmar el pago. Para pedir en efectivo, llama a un mesero.</p>
              </div>
            </div>
            {orderError ? <OrderErrorMessage error={orderError} /> : null}
          </div>
          <RecoverOrderNotice restaurantId={restaurant.id} />

          <div className="sticky top-[68px] z-20 -mx-3 mb-3 border-y border-[var(--border)] bg-[var(--surface)]/95 px-3 py-3 backdrop-blur sm:mx-0 sm:rounded-[1.5rem] sm:border">
            <div className="flex gap-2 overflow-x-auto pb-1">
              <CategoryButton active={selectedCategory === "all"} label="Todo" onClick={() => setSelectedCategory("all")} />
              {categories.map((category) => (
                <CategoryButton active={selectedCategory === category.id} key={category.id} label={category.name} onClick={() => setSelectedCategory(category.id)} />
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {filteredProducts.map((product) => (
              <ProductTile config={configByProduct[product.id]} key={product.id} onSelect={() => setSelectedProduct(product)} product={product} />
            ))}
          </div>

          {!filteredProducts.length ? <div className="rounded-[1.25rem] bg-[var(--surface)] p-6 text-center text-sm font-semibold text-[var(--muted)]">No hay productos disponibles en esta categoría.</div> : null}
        </section>

      </div>

      {cartQuantity > 0 ? (
        <button
          data-public-cart-bar
          className="fixed inset-x-3 bottom-3 z-40 flex h-14 items-center justify-between rounded-full bg-[var(--primary)] px-5 text-sm font-black text-[var(--color-on-primary)] shadow-2xl"
          onClick={() => setDrawerOpen(true)}
          type="button"
        >
          <span className="inline-flex items-center gap-2"><ShoppingCart className="h-4 w-4" />Pedido ({cartQuantity})</span>
          <span>{formatMoney(total, settings?.currency)}</span>
        </button>
      ) : null}
      </>
      )}

      {drawerOpen ? (
        <PublicCheckoutSheet count={cartQuantity} theme={theme} sealUrl={restaurant.logoUrl} onClose={() => setDrawerOpen(false)}>
          <PublicOrderPanel
            cart={cart} cartJson={cartJson} changeQuantity={changeQuantity} compact
            dynamicQrAvailable={bankQrAvailable}
            notes={orderNotes} orderError={orderError} orderType="pickup" paymentMethod="qr" fulfillmentMode="now"
            requiresInvoice={requiresInvoice} restaurant={restaurant} table={{ ...table, code: tableAccessKey }}
            deliveryZones={[]} businessHours={[]} businessStatus={businessStatus}
            setOrderType={() => {}} setPaymentMethod={() => {}} setFulfillmentMode={() => {}}
            setRequiresInvoice={setRequiresInvoice} settings={settings} total={total} onBackToMenu={() => setDrawerOpen(false)}
          />
        </PublicCheckoutSheet>
      ) : null}

      {selectedProduct ? (
        <ProductOptionModal
          demoTheme={theme}
          config={configByProduct[selectedProduct.id]}
          product={selectedProduct}
          onAdd={addConfiguredProduct}
          onClose={() => setSelectedProduct(null)}
        />
      ) : null}
    </main>
  );
}

function CategoryButton({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return (
    <button
      className={cn(
        "h-11 shrink-0 rounded-full px-4 text-sm font-black transition",
        active ? "bg-[var(--primary)] text-[var(--color-on-primary)]" : "bg-[var(--primary-light)] text-[var(--muted)] hover:text-[var(--primary-dark)]",
      )}
      onClick={onClick}
      type="button"
    >
      {label}
    </button>
  );
}

function OrderErrorMessage({ error }: { error: string }) {
  const message =
    error === "no-open-cash"
      ? "La caja esta cerrada. El restaurante debe abrir caja para recibir pedidos."
      : error === "phone-required"
        ? "Para pedidos en mesa el WhatsApp es obligatorio para identificarte y avisarte del estado."
      : error === "table-qr-required"
        ? "Desde el QR de la mesa solo puedes pagar con QR bancario. Para pedir en efectivo, llama a un mesero."
      : error === "qr-unavailable"
        ? "El pago bancario no está disponible. Llama a un mesero para que tome tu pedido."
      : error === "invoice"
        ? "Completa los datos de factura para confirmar el pedido."
      : error === "invoice-disabled"
        ? "Este restaurante no tiene factura habilitada para pedidos en mesa."
      : error === "product-configuration"
        ? "Uno de los productos necesita una variante u opcion valida. Vuelve a agregarlo al pedido."
        : "No se pudo confirmar el pedido. Revisa los datos e intenta nuevamente.";

  return <div className="mt-4 rounded-2xl bg-[var(--color-danger-soft)] p-3 text-sm font-bold text-[var(--color-danger-strong)]">{message}</div>;
}

function ProductTile({ product, config, onSelect }: { product: Product; config?: ProductConfigMap[string]; onSelect: () => void }) {
  const hasConfiguration = Boolean(config?.variants.length || config?.optionGroups.length);
  const availabilityLabels = productAvailabilityLabels(product);

  return (
    <article className="grid grid-cols-[88px_1fr] gap-3 rounded-[1.25rem] border border-[var(--border)] bg-[var(--surface)] p-3 text-[var(--text)] shadow-sm sm:block sm:p-4">
      <div className="aspect-square overflow-hidden rounded-2xl bg-[var(--primary-light)] sm:aspect-[4/3]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img alt={product.name} className="h-full w-full object-cover" src={product.imageUrl || defaultImage} style={productImageFitStyle(product)} />
      </div>
      <div className="min-w-0 sm:mt-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[10px] font-black uppercase tracking-[0.12em] text-[var(--primary)]">Producto</p>
          {hasConfiguration ? <span className="rounded-full bg-[var(--primary-light)] px-2 py-1 text-[10px] font-black text-[var(--primary-dark)]">Configurable</span> : null}
        </div>
        <h3 className="truncate text-lg font-black leading-5">{product.name}</h3>
        <p className="mt-1 line-clamp-2 text-sm leading-5 text-[var(--muted)]">{product.description || "Listo para pedir en mesa."}</p>
        {availabilityLabels.length ? (
          <span className="mt-2 flex flex-wrap gap-1.5">
            {availabilityLabels.slice(0, 2).map((label) => (
              <span className="inline-flex max-w-full items-center gap-1 rounded-full bg-[var(--primary-light)] px-2 py-1 text-[10px] font-black text-[var(--primary-dark)]" key={label}>
                <CalendarClock className="h-3 w-3 shrink-0" />
                <span className="truncate">{label}</span>
              </span>
            ))}
          </span>
        ) : null}
        <button className={buttonClasses("secondary", "mt-3 min-h-10 w-full bg-[var(--color-neutral-100)] font-black")} onClick={onSelect} type="button">
          {hasConfiguration ? "Personalizar" : "Agregar"} {formatMoney(product.price)}
        </button>
      </div>
    </article>
  );
}
