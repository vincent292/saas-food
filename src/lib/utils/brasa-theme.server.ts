import "server-only";
import { cookies } from "next/headers";
import { brasaDemoSlug, brasaThemeCookie, type BrasaTheme } from "./brasa-demo";

export async function readBrasaTheme(slug: string, requested?: string): Promise<BrasaTheme | undefined> {
  if (slug !== brasaDemoSlug) return undefined;
  if (requested === "horno" || requested === "terraza") return requested;

  const saved = (await cookies()).get(brasaThemeCookie)?.value;
  return saved === "terraza" ? "terraza" : "horno";
}
