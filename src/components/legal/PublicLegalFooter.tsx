"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const internalPrefixes = ["/admin", "/dueno", "/cocina", "/caja", "/delivery", "/api", "/riders"];

function isInternalPath(pathname: string) {
  return internalPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export function PublicLegalFooter() {
  const pathname = usePathname();

  if (isInternalPath(pathname)) return null;

  return (
    <footer className="public-legal-footer">
      <div className="public-legal-footer-inner">
        <address>
          <strong>Yopido</strong>
          <span>Proveedor de servicios tecnológicos</span>
          <span>Avenida América, Cochabamba 2500, Bolivia</span>
        </address>
        <nav aria-label="Información legal">
          <Link href="/informacion-legal">Información legal</Link>
          <Link href="/privacidad">Privacidad</Link>
          <Link aria-label="Términos y condiciones" href="/terminos">Términos</Link>
          <Link href="/eliminar-cuenta">Eliminar cuenta</Link>
          <Link href="/soporte">Soporte</Link>
        </nav>
        <small>© {new Date().getFullYear()} Yopido</small>
      </div>
    </footer>
  );
}
