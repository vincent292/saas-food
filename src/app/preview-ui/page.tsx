import type { Metadata } from "next";
import { DesignPreviewClient } from "@/components/preview/DesignPreviewClient";

export const metadata: Metadata = {
  title: "Vista previa del rediseño",
  description: "Recorrido interactivo del sistema de diseño Yopido Horizon UI con datos de demostración.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function DesignPreviewPage() {
  return <DesignPreviewClient />;
}
