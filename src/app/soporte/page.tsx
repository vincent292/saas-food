import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell } from "@/components/legal/LegalPageShell";

export const metadata: Metadata = {
  title: "Soporte y seguridad",
  description:
    "Canal oficial de soporte técnico, privacidad y reportes de seguridad o abuso infantil (CSAE) de Yopido y Yopido POS.",
};

export default function SupportPage() {
  return (
    <LegalPageShell title="Soporte y seguridad" updatedAt="4 de diciembre de 2026">
      <section className="space-y-3">
        <h2>Contacto oficial</h2>
        <p>
          Para soporte técnico de <strong>yopido.shop</strong> y de la aplicación móvil <strong>Yopido POS</strong> (
          <code>com.yopido.pos</code>), consultas sobre privacidad o incidencias operativas, escríbenos a nuestro canal
          oficial:
        </p>
        <ul>
          <li>
            <strong>Correo oficial de soporte y privacidad:</strong>{" "}
            <a className="font-bold text-[var(--primary)] underline" href="mailto:yopido.shop@gmail.com">
              yopido.shop@gmail.com
            </a>
          </li>
          <li>
            <strong>Responsable:</strong> Yopido · Avenida América, Cochabamba 2500, Bolivia
          </li>
          <li>
            <strong>Horario de atención estándar:</strong> lunes a sábado, respuesta inicial dentro de 24 a 48 horas
            hábiles.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2>Estándares de seguridad y protección infantil (CSAE / CSAM)</h2>
        <p>
          <strong>Yopido</strong> y <strong>Yopido POS</strong> mantienen una política estricta de{" "}
          <strong>tolerancia cero</strong> frente a la explotación y abuso sexual infantil (CSAE), material de abuso
          sexual infantil (CSAM), acoso, amenazas y cualquier contenido ilícito en la plataforma o en los canales de
          mensajería vinculados.
        </p>
        <ul>
          <li>
            <strong>Cómo reportar:</strong> dentro de la bandeja de WhatsApp de Yopido POS usando la acción{" "}
            <strong>Reportar conversación</strong>, o escribiendo directamente a{" "}
            <a
              className="font-bold text-[var(--primary)] underline"
              href="mailto:yopido.shop@gmail.com?subject=Reporte%20urgente%20de%20seguridad%20y%20protecci%C3%B3n%20infantil%20-%20Yopido"
            >
              yopido.shop@gmail.com
            </a>{" "}
            con el asunto <em>Reporte urgente de seguridad</em>.
          </li>
          <li>
            <strong>Protocolo de respuesta:</strong> los reportes de seguridad crítica y abuso infantil se priorizan de
            inmediato, con revisión y acción (bloqueo, remoción y suspensión de cuenta o integración) en menos de{" "}
            <strong>24 horas</strong>, preservación de evidencia y notificación a las autoridades competentes cuando
            corresponda conforme a la ley.
          </li>
          <li>
            <strong>Punto de contacto de seguridad infantil:</strong> Equipo de Seguridad y Cumplimiento de Yopido (
            <a className="font-bold text-[var(--primary)] underline" href="mailto:yopido.shop@gmail.com">
              yopido.shop@gmail.com
            </a>
            ).
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2>Ayuda rápida</h2>
        <ul>
          <li>
            <Link className="font-bold text-[var(--primary)] underline" href="/eliminar-cuenta">
              Eliminar mi cuenta y datos
            </Link>
          </li>
          <li>
            <Link className="font-bold text-[var(--primary)] underline" href="/privacidad">
              Política de privacidad
            </Link>
          </li>
          <li>
            <Link className="font-bold text-[var(--primary)] underline" href="/terminos">
              Términos y condiciones de uso
            </Link>
          </li>
          <li>
            <Link className="font-bold text-[var(--primary)] underline" href="/informacion-legal">
              Información legal
            </Link>
          </li>
        </ul>
      </section>
    </LegalPageShell>
  );
}
