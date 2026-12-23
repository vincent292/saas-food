import type { Metadata, Viewport } from "next";
import { Barlow_Condensed } from "next/font/google";
import { BarsMenuExperience } from "@/components/public-menu/themes/bars/BarsMenuExperience";

const barlowCondensed = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["700", "800", "900"],
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#080808",
  colorScheme: "dark",
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "BARS · Menú Digital Interactivo",
  description: "No nos merecen pero sí nos necesitan. Hamburguesas a la parrilla, fries y combos en Cochabamba por yopido.shop.",
};

export default function BarsDemoMenuPage() {
  return <BarsMenuExperience displayFontClass={barlowCondensed.className} />;
}
