import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell } from "@/components/legal/LegalPageShell";

export const metadata: Metadata = {
  title: "Términos y condiciones de uso",
  description: "Términos y condiciones de uso de yopido.shop y la aplicación móvil Yopido POS.",
};

export default function TermsPage() {
  return (
    <LegalPageShell title="Términos y condiciones de uso" updatedAt="4 de diciembre de 2026">
      <section className="space-y-3">
        <h2>Uso de la plataforma y Yopido POS</h2>
        <p>
          <strong>yopido.shop</strong> y la aplicación móvil <strong>Yopido POS</strong> (<code>com.yopido.pos</code>)
          conforman una plataforma tecnológica para que restaurantes y comercios gestionen catálogos, pedidos físicos,
          mesas, caja, impresión de comandas, sucursales, personal y canales de comunicación con clientes.
        </p>
        <p>
          Cada comercio es responsable de la información que publica, los precios, la disponibilidad de productos, la
          emisión de facturas o comprobantes aplicables, la atención a sus clientes y el cumplimiento de la normativa
          comercial y tributaria vigente en su jurisdicción.
        </p>
      </section>

      <section className="space-y-3">
        <h2>Cuentas, roles y seguridad</h2>
        <p>
          El acceso a Yopido POS requiere una cuenta asignada con un rol activo (dueño/administrador, cajero o mesero).
          Cada usuario debe mantener la confidencialidad de sus credenciales y cerrar sesión al dejar de operar en
          dispositivos compartidos. El titular del comercio es responsable de administrar los permisos de su equipo y
          revocar accesos cuando corresponda.
        </p>
        <p>
          Cualquier usuario puede gestionar la baja de su acceso desde la app o desde{" "}
          <Link className="font-bold text-[var(--primary)] underline" href="/eliminar-cuenta">
            www.yopido.shop/eliminar-cuenta
          </Link>
          .
        </p>
      </section>

      <section className="space-y-3">
        <h2>Pagos presenciales y cobros de pedidos físicos</h2>
        <p>
          Yopido POS registra pagos presenciales de alimentos, bebidas y servicios físicos del restaurante (efectivo,
          QR bancario, transferencia o tarjeta registrada en mostrador). La aplicación móvil Yopido POS no comercializa
          bienes digitales, suscripciones in-app ni licencias de software dentro de la aplicación.
        </p>
      </section>

      <section className="space-y-3">
        <h2>Integraciones externas</h2>
        <p>
          Algunas funciones dependen de servicios de terceros como Supabase, Google OAuth, Expo Push / FCM / APNs, Meta
          / WhatsApp Business, proveedores de almacenamiento e instituciones bancarias integradas para QR. El uso de
          esas funciones también está sujeto a la disponibilidad y condiciones de dichos proveedores.
        </p>
      </section>

      <section className="space-y-3">
        <h2>Contenido, uso aceptable y tolerancia cero</h2>
        <p>
          Está estrictamente prohibido utilizar la plataforma o la mensajería de WhatsApp Business integrada para
          actividades ilegales, fraude, acoso, suplantación de identidad, difusión de contenido abusivo u ofensivo o
          cualquier forma de explotación o abuso sexual infantil (CSAE/CSAM).
        </p>
        <p>
          Podemos suspender o cancelar cuentas o integraciones ante indicios de incumplimiento y reportar incidentes
          graves a las autoridades competentes. Para reportar contenido abusivo o un incidente de seguridad, utiliza el
          botón de reporte en la app o visita{" "}
          <Link className="font-bold text-[var(--primary)] underline" href="/soporte">
            www.yopido.shop/soporte
          </Link>
          .
        </p>
      </section>

      <section className="space-y-3">
        <h2>Mensajería de WhatsApp</h2>
        <p>
          Cada restaurante debe contar con la autorización de sus clientes para las comunicaciones que inicia y respetar
          las solicitudes de no recibir más mensajes. No se permite enviar spam, listas compradas o mensajes engañosos,
          ni usar el canal para productos u operaciones prohibidos por las políticas de WhatsApp y Meta.
        </p>
        <p>
          La integración operativa admite respuestas dentro de la ventana de atención vigente de WhatsApp Business y
          bloquea texto libre fuera de esa ventana. Los cargos de Meta y la elegibilidad de cada número dependen de
          Meta.
        </p>
      </section>

      <section className="space-y-3">
        <h2>Propiedad intelectual</h2>
        <p>
          El software, marcas, interfaces, logotipos y documentación de Yopido pertenecen a Yopido o a sus licenciantes.
          Los catálogos, fotografías, marcas y textos cargados por cada restaurante permanecen bajo la titularidad y
          responsabilidad del respectivo comercio.
        </p>
      </section>

      <section className="space-y-3">
        <h2>Privacidad y contacto</h2>
        <p>
          El tratamiento de datos personales se rige por nuestra{" "}
          <Link className="font-bold text-[var(--primary)] underline" href="/privacidad">
            Política de privacidad
          </Link>
          . Para consultas legales o de soporte escribe a{" "}
          <a className="font-bold text-[var(--primary)] underline" href="mailto:yopido.shop@gmail.com">
            yopido.shop@gmail.com
          </a>
          .
        </p>
      </section>
    </LegalPageShell>
  );
}
