import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell } from "@/components/legal/LegalPageShell";

export const metadata: Metadata = {
  title: "Eliminación de cuenta y datos",
  description:
    "Instrucciones para eliminar tu cuenta y datos personales en Yopido POS (com.yopido.pos) y yopido.shop.",
};

export default function DeleteAccountPage() {
  return (
    <LegalPageShell title="Eliminación de cuenta y datos" updatedAt="4 de diciembre de 2026">
      <section className="space-y-3">
        <h2>Cómo eliminar tu cuenta desde la app Yopido POS</h2>
        <p>
          Si tienes acceso a la aplicación móvil <strong>Yopido POS</strong> (<code>com.yopido.pos</code>), puedes
          eliminar tu cuenta directamente desde tu dispositivo:
        </p>
        <ol className="list-decimal space-y-2 pl-6">
          <li>Inicia sesión en Yopido POS con tu cuenta.</li>
          <li>
            Toca el encabezado con el nombre de tu restaurante para abrir <strong>Mi cuenta</strong> (o usa la opción{" "}
            <strong>Eliminar mi cuenta</strong> en la pantalla de selección de restaurante).
          </li>
          <li>
            Pulsa <strong>Eliminar mi cuenta</strong>, revisa el detalle de los datos que se borran y confirma
            escribiendo <code>ELIMINAR</code>.
          </li>
          <li>
            La app desconectará tus notificaciones push, revocará tus accesos de sucursal, cerrará tu sesión y ejecutará
            la baja definitiva de tu cuenta.
          </li>
        </ol>
        <p>
          Nota para titulares de negocio: si eres el único administrador activo de un restaurante en operación, primero
          asigna otro administrador o solicita el cierre del negocio por correo para evitar dejar operaciones activas
          sin responsable.
        </p>
      </section>

      <section className="space-y-3">
        <h2>Cómo solicitar la eliminación sin reinstalar la app</h2>
        <p>
          Si ya desinstalaste <strong>Yopido POS</strong> o no puedes iniciar sesión, puedes solicitar la eliminación
          total de tu cuenta o de datos específicos escribiendo desde tu correo registrado a{" "}
          <a className="font-bold text-[var(--primary)] underline" href="mailto:yopido.shop@gmail.com?subject=Solicitud%20de%20eliminaci%C3%B3n%20de%20cuenta%20-%20Yopido%20POS">
            yopido.shop@gmail.com
          </a>
          .
        </p>
        <ul>
          <li>
            <strong>Asunto sugerido:</strong> Solicitud de eliminación de cuenta - Yopido POS
          </li>
          <li>
            <strong>Datos a incluir:</strong> correo electrónico de tu cuenta y nombre del restaurante o sucursal (si
            aplica).
          </li>
          <li>
            <strong>Seguridad:</strong> nunca envíes contraseñas, tokens de acceso, fotografías de tarjetas ni
            documentos bancarios.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2>Cerrar y eliminar un restaurante</h2>
        <p>El titular puede solicitar el cierre desde Sucursales en el panel web. También puede incluir su cuenta personal si no tiene otros negocios vinculados. Hay siete días para cancelar el cierre programado. Un cierre administrativo confirmado puede ejecutarse de inmediato. Consulta tus <a href="/eliminar-restaurante">solicitudes de eliminación</a>.</p>
        <h2>Qué datos se eliminan y cuáles pueden conservarse</h2>
        <ul>
          <li>
            <strong>Se elimina de forma permanente:</strong> credenciales de acceso y autenticación, nombre, correo,
            teléfono y datos personales del perfil, asignaciones y membresías a sucursales, escaneos activos de mesa,
            tokens de notificaciones push y caché local de sesión en el dispositivo. Una vez completada la baja, no es
            posible volver a iniciar sesión con la cuenta eliminada.
          </li>
          <li>
            <strong>Se conserva únicamente cuando existe obligación legal, contable o de seguridad:</strong> registros
            comerciales del restaurante (pedidos emitidos, movimientos y cierres de caja, comprobantes de venta y
            registros de auditoría antifraude) que pertenecen a la contabilidad del comercio y se mantienen disociados
            de tus credenciales personales eliminadas durante el periodo y las obligaciones contables y tributarias aplicables.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2>Plazos de atención</h2>
        <ul>
          <li>
            <strong>Desde la app Yopido POS:</strong> la revocación de sesión, desconexión de push y eliminación o
            anonimización irreversible del perfil se ejecutan de forma inmediata.
          </li>
          <li>
            <strong>Por correo electrónico:</strong> acusamos recibo en un máximo de <strong>72 horas hábiles</strong> y
            completamos la verificación y eliminación definitiva en un plazo máximo de{" "}
            <strong>15 días calendario</strong> (nunca más de 30 días).
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2>Enlaces relacionados</h2>
        <ul>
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
            <Link className="font-bold text-[var(--primary)] underline" href="/soporte">
              Soporte y reportes de seguridad
            </Link>
          </li>
        </ul>
      </section>
    </LegalPageShell>
  );
}
