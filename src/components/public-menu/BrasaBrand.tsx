import { Barlow_Condensed } from "next/font/google";
import { BrandLogo } from "@/components/brand/BrandLogo";
import type { BrasaTheme } from "@/lib/utils/brasa-demo";
import styles from "./BrasaMenu.module.css";

export const brasaDisplay = Barlow_Condensed({ subsets: ["latin"], weight: "800", variable: "--brasa-condensed" });

export function BrasaPlatformLogo({ theme }: { theme: BrasaTheme }) {
  return <BrandLogo className={styles.platformLogo} variant={theme === "horno" ? "monochromeWhite" : "monochromeBlue"} />;
}

export function BrasaSeal({ src }: { src: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img alt="" className={styles.seal} src={src} width="42" height="42" />;
}
