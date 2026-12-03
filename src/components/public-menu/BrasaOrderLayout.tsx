import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { RestaurantLayout } from "@/components/layout/RestaurantLayout";
import { RestaurantThemeProvider } from "@/components/restaurant/RestaurantThemeProvider";
import { presentBrasaRestaurant, type BrasaTheme } from "@/lib/utils/brasa-demo";
import { readBrasaTheme } from "@/lib/utils/brasa-theme.server";
import { publicRestaurantPath } from "@/lib/utils/public-routes";
import type { Restaurant } from "@/types/restaurant.types";
import { brasaDisplay, BrasaPlatformLogo, BrasaSeal } from "./BrasaBrand";
import styles from "./BrasaMenu.module.css";

export async function BrasaOrderLayout({ restaurant, children }: { restaurant: Restaurant; children: ReactNode }) {
  const theme = await readBrasaTheme(restaurant.slug);
  if (!theme) {
    return <RestaurantLayout restaurant={restaurant} showCart={false} showMobileNav={false}>{children}</RestaurantLayout>;
  }

  const demo = presentBrasaRestaurant(restaurant);
  return (
    <RestaurantThemeProvider>
      <div className={`${styles.menu} ${styles.orderPage} ${brasaDisplay.variable}`} data-brasa-theme={theme}>
        <header className={styles.orderPageHeader}>
          <div>
            <Link className={styles.orderPageHome} href={publicRestaurantPath(restaurant.slug)}>
              <ArrowLeft aria-hidden="true" size={18} />
              <BrasaSeal src={demo.logoUrl} />
              <span>{demo.name}<small>Volver a la carta</small></span>
            </Link>
            <BrasaPlatformLogo theme={theme} />
          </div>
        </header>
        <div className={styles.orderPageBody}>{children}</div>
      </div>
    </RestaurantThemeProvider>
  );
}

export function BrasaOrderSurface({ theme, children }: { theme?: BrasaTheme; children: ReactNode }) {
  return (
    <RestaurantThemeProvider>
      {theme ? <div className={`${styles.menu} ${styles.orderPage} ${brasaDisplay.variable}`} data-brasa-theme={theme}>{children}</div> : children}
    </RestaurantThemeProvider>
  );
}
