import { ArrowDown, ArrowRight, Clock3, MapPin, Plus, ReceiptText, Search, ShoppingBag, UsersRound, X } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useRef } from "react";
import { PublicCustomerAccountButton } from "@/components/customer/PublicCustomerAccountButton";
import { brasaThemes, type BrasaTheme } from "@/lib/utils/brasa-demo";
import { formatMoney } from "@/lib/utils/money";
import { productAvailabilityLabels } from "@/lib/utils/product-availability";
import { publicRestaurantPath } from "@/lib/utils/public-routes";
import type { Category, Product, ProductStockAvailability } from "@/types/product.types";
import { BrasaPlatformLogo, BrasaSeal } from "./BrasaBrand";
import styles from "./BrasaMenu.module.css";

type BrasaMenuProps = {
  theme: BrasaTheme;
  onThemeChange: (theme: BrasaTheme) => void;
  slug: string;
  name: string;
  status: string;
  logo: string;
  categories: Category[];
  products: Product[];
  stockByProduct: Map<string, ProductStockAvailability>;
  category: string;
  onCategoryChange: (category: string) => void;
  query: string;
  onQueryChange: (query: string) => void;
  onProduct: (product: Product) => void;
  onHours?: () => void;
  onInfo?: () => void;
  tableService?: ReactNode;
  onCart: () => void;
  cartQuantity: number;
  total: number;
};

export function BrasaMenu({
  theme, onThemeChange, slug, name, status, logo, categories, products, stockByProduct,
  category, onCategoryChange, query, onQueryChange, onProduct, onHours, onInfo, onCart, cartQuantity, total, tableService,
}: BrasaMenuProps) {
  const carta = useRef<HTMLDivElement>(null);
  const sections = new Map<string, Product[]>();
  const testProducts: Product[] = [];
  for (const product of products) {
    if (/^prueba(?: de pagos)?$/i.test(product.name.trim())) {
      testProducts.push(product);
    } else {
      const section = sections.get(product.categoryId) ?? [];
      section.push(product);
      sections.set(product.categoryId, section);
    }
  }
  const categoryIds = new Set(categories.map(({ id }) => id));
  const groups = categories.map(({ id, name }) => ({ id, name, products: sections.get(id) ?? [] }));
  const uncategorized = [...sections].filter(([id]) => !categoryIds.has(id)).flatMap(([, products]) => products);
  if (uncategorized.length) groups.push({ id: "other", name: "Otros", products: uncategorized });

  function selectCategory(id: string) {
    onCategoryChange(id);
    const top = carta.current?.getBoundingClientRect().top;
    if (top !== undefined && top < 64) carta.current?.scrollIntoView({ block: "start" });
  }

  return (
    <div className={styles.frame} id="inicio-brasa">
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <div className={styles.menuLockup}>
            <a aria-label={`Inicio de ${name}`} className={styles.wordmark} href="#inicio-brasa">
              <BrasaSeal src={logo} />
              <span>{name}</span>
            </a>
            <BrasaPlatformLogo theme={theme} />
          </div>
          <div aria-label="Estilo del menú" className={styles.switcher} role="group">
            {(Object.keys(brasaThemes) as BrasaTheme[]).map((id) => (
              <button aria-pressed={id === theme} key={id} onClick={() => onThemeChange(id)} type="button">
                {brasaThemes[id].label}
              </button>
            ))}
          </div>
          <button aria-label={cartQuantity ? `Tu pedido, ${cartQuantity} producto${cartQuantity === 1 ? "" : "s"}` : "Tu pedido"} className={styles.headerCart} onClick={onCart} type="button">
            <ShoppingBag size={19} />
            <span className={styles.headerCartLabel}>Tu pedido</span>
            {cartQuantity > 0 && <span className={styles.cartCount}>{cartQuantity}</span>}
          </button>
        </div>
      </header>

      {theme === "horno" ? (
        <section aria-labelledby="brasa-title" className={styles.hornoCover}>
          <picture className={styles.hornoPhoto}>
            <source media="(max-width: 640px)" srcSet="/demo/brasa/horno-vertical.webp" />
            <img src={brasaThemes.horno.image} alt="" fetchPriority="high" />
          </picture>
          <div className={styles.hornoCoverInner}>
            <p className={styles.coverLocation}>Pizzería de barrio · Cochabamba</p>
            <h1 id="brasa-title"><span>La Brasa</span><br />Circular</h1>
            <p className={styles.hornoDescription}>Pizzas al horno para compartir.</p>
            <div className={styles.coverActions}>
              <a className={styles.coverCta} href="#carta">Ver la carta <ArrowDown size={18} /></a>
              {onHours ? <CoverHours onClick={onHours} status={status} /> : null}
            </div>
          </div>
        </section>
      ) : (
        <section aria-labelledby="brasa-title" className={styles.terrazaCover}>
          <div className={styles.terrazaCoverInner}>
            <div className={styles.terrazaWords}>
              <p className={styles.coverLocation}>Pizzería de barrio · Cochabamba</p>
              <h1 id="brasa-title">La Brasa<br /><em>Circular</em></h1>
              <p>Pizzas familiares, bocados y café.</p>
              <div className={styles.coverActions}>
                <a className={styles.coverCta} href="#carta">Ver la carta <ArrowDown size={18} /></a>
                {onHours ? <CoverHours onClick={onHours} status={status} /> : null}
              </div>
            </div>
            <figure className={styles.terrazaPhoto}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img alt="Pizza recién servida en una terraza de Cochabamba" fetchPriority="high" src={brasaThemes.terraza.image} />
            </figure>
          </div>
        </section>
      )}

      {tableService}
      <div className={styles.catalog} id="carta" ref={carta}>
        <div className={styles.catalogHeader}>
          <h2>La carta</h2>
          <div className={styles.search}>
            <Search size={18} aria-hidden="true" />
            <input aria-label="Buscar en la carta" onChange={(event) => onQueryChange(event.target.value)} placeholder="Buscar en la carta" type="search" value={query} />
            {query && <button aria-label="Borrar búsqueda" onClick={() => onQueryChange("")} type="button"><X size={16} /></button>}
          </div>
        </div>
        <nav aria-label="Categorías de la carta" className={styles.categoryBar}>
          <button aria-pressed={category === "all"} onClick={() => selectCategory("all")} type="button">Todo</button>
          {categories.map(({ id, name }) => (
            <button aria-pressed={category === id} key={id} onClick={() => selectCategory(id)} type="button">{name}</button>
          ))}
        </nav>

        {groups.filter((group) => group.products.length > 0).map(({ id, name, products }) => (
          <section aria-labelledby={`brasa-category-${id}`} className={styles.category} key={id}>
            <div className={styles.categoryTitle}>
              <h3 id={`brasa-category-${id}`}>{name}</h3>
              <span aria-hidden="true" />
            </div>
            <div className={styles.dishes}>
              {products.map((product) => (
                <BrasaDish availability={stockByProduct.get(product.id)} key={product.id} onSelect={() => onProduct(product)} product={product} />
              ))}
            </div>
          </section>
        ))}

        {testProducts.length > 0 && (
          <details className={styles.testProducts} open={query.trim() ? true : undefined}>
            <summary>Artículos de prueba</summary>
            <div className={styles.dishes}>
              {testProducts.map((product) => (
                <BrasaDish availability={stockByProduct.get(product.id)} key={product.id} onSelect={() => onProduct(product)} product={product} />
              ))}
            </div>
          </details>
        )}
        {products.length === 0 && (
          <div className={styles.empty}>
            <p>{query.trim() ? "No encontramos platos con esa búsqueda." : "Esta categoría todavía no tiene platos."}</p>
            <button className={styles.coverCta} onClick={() => { onQueryChange(""); selectCategory("all"); }} type="button">Ver toda la carta</button>
          </div>
        )}
      </div>

      <footer aria-label="Información del restaurante" className={styles.footer}>
        <span className={styles.footerName}>{name}</span>
        <div>
          {onInfo ? <button onClick={onInfo} type="button"><MapPin size={17} /> Información</button> : null}
          {onHours ? <button onClick={onHours} type="button"><Clock3 size={17} /> Horarios</button> : null}
          <Link href={publicRestaurantPath(slug, "seguimiento")}><ReceiptText size={17} /> Rastrear pedido</Link>
          {!tableService ? <Link href={publicRestaurantPath(slug, "grupo/nuevo")}><UsersRound size={17} /> Pedido grupal</Link> : null}
          <PublicCustomerAccountButton compact tone="surface" />
        </div>
      </footer>
      {cartQuantity > 0 && (
        <button data-public-cart-bar className={styles.cartBar} onClick={onCart} type="button">
          <ShoppingBag size={19} /> <span>Ver pedido <small>({cartQuantity})</small></span>
          <strong>{formatMoney(total)}</strong><ArrowRight size={18} />
        </button>
      )}
    </div>
  );
}

function CoverHours({ onClick, status }: { onClick: () => void; status: string }) {
  return <button className={styles.hours} onClick={onClick} type="button"><Clock3 size={16} />{status}</button>;
}

function BrasaDish({ availability, onSelect, product }: { availability?: ProductStockAvailability; onSelect: () => void; product: Product }) {
  const inStock = availability?.isAvailableHere ?? true;
  const alternative = availability?.alternatives[0];
  const availabilityLabels = productAvailabilityLabels(product);

  return (
    <article className={styles.dish}>
      <div className={styles.dishPhoto}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img alt="" height="420" loading="lazy" src={product.imageUrl} width="420" />
      </div>
      <div className={styles.dishDetails}>
        <h4>{product.name}</h4>
        {product.description && <p className={styles.dishDescription}>{product.description}</p>}
        {availabilityLabels.length > 0 && <p className={styles.availability}>{availabilityLabels.join(" · ")}</p>}
        <div className={styles.dishOrder}>
          <div>
            <strong>{formatMoney(product.price)}</strong>
            {product.compareAtPrice ? <del>{formatMoney(product.compareAtPrice)}</del> : null}
          </div>
          {inStock ? (
            <button aria-label={`Elegir ${product.name}`} onClick={onSelect} type="button"><Plus size={21} /></button>
          ) : <span className={styles.soldOut}>Agotado</span>}
        </div>
        {!inStock && alternative && <Link className={styles.alternative} href={publicRestaurantPath(alternative.restaurantSlug)}>Disponible en {alternative.restaurantName}</Link>}
      </div>
    </article>
  );
}
