import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell } from "@/components/legal/LegalPageShell";

export const metadata: Metadata = {
  title: "Política de privacidad",
  description: "Política de privacidad de yopido.shop y la aplicación móvil Yopido POS.",
};

export default function PrivacyPage() {
  return (
    <LegalPageShell title="Política de privacidad" updatedAt="4 de diciembre de 2026">
      <section className="space-y-3">
        <h2>Alcance y responsable</h2>
        <p>
          Esta política aplica a la plataforma web <strong>yopido.shop</strong> y a la aplicación móvil{" "}
          <strong>Yopido POS</strong> (identificador de paquete <code>com.yopido.pos</code>), operadas por{" "}
          <strong>Yopido</strong> (Avenida América, Cochabamba 2500, Bolivia).
        </p>
        <p>
          Yopido POS está diseñada exclusivamente para personal autorizado de restaurantes y comercios (dueños,
          administradores, cajeros y meseros). No está dirigida a menores de edad y no muestra anuncios de terceros ni
          realiza seguimiento publicitario entre aplicaciones.
        </p>
      </section>

      <section className="space-y-3">
        <h2>Información que recopilamos y tratamos</h2>
        <ul>
          <li>
            <strong>Datos de cuenta y perfil del personal:</strong> nombre completo, correo electrónico, identificador
            interno de usuario, rol asignado y sucursales vinculadas (inicio de sesión mediante correo y contraseña o
            Google OAuth).
          </li>
          <li>
            <strong>Operación de pedidos, mesas y caja:</strong> pedidos creados o gestionados, turnos de meseros,
            aperturas y cierres de caja, movimientos de pago en efectivo o QR bancario, referencias de pago y, cuando el
            comercio lo requiere, nombre y teléfono del cliente del pedido para entrega o seguimiento.
          </li>
          <li>
            <strong>Fotos y comprobantes adjuntos:</strong> imágenes seleccionadas desde la galería o tomadas con la
            cámara únicamente cuando el operador adjunta un comprobante de pago en efectivo o transferencia.
          </li>
          <li>
            <strong>Notificaciones push (opcional):</strong> si activas los avisos de pedidos en Mi cuenta, registramos
            el token push de Expo/FCM/APNs, la plataforma, la versión de la app y el nombre/marca del dispositivo para
            entregar alertas operativas de tu restaurante.
          </li>
          <li>
            <strong>Mensajería de WhatsApp Business:</strong> en sucursales con WhatsApp Business conectado, los cajeros
            autorizados acceden al nombre, número telefónico y mensajes de los clientes de su sucursal para responder
            consultas y gestionar pedidos.
          </li>
          <li>
            <strong>Almacenamiento local y dispositivos cercanos:</strong> guardamos el token de sesión cifrado mediante
            el almacenamiento seguro del sistema (Android Keystore / iOS Keychain). En el dispositivo se guardan
            borradores de pedidos y la configuración de impresora térmica local (Bluetooth BLE, Bluetooth vinculado, USB
            o red local Wi-Fi); los tickets se envían directamente a la impresora elegida.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2>Permisos del dispositivo en Yopido POS</h2>
        <ul>
          <li>
            <strong>Cámara:</strong> escanear códigos QR de mesas y fotografiar comprobantes de pago. Si la rechazas,
            puedes ingresar el código de mesa manualmente o elegir imágenes desde la galería.
          </li>
          <li>
            <strong>Fotos / Selector multimedia del sistema:</strong> adjuntar comprobantes de pago elegidos
            explícitamente por el operador.
          </li>
          <li>
            <strong>Notificaciones:</strong> recibir alertas de nuevos pedidos y llamadas de mesa (activación
            voluntaria).
          </li>
          <li>
            <strong>Bluetooth, red local y servicio en primer plano (dispositivo conectado):</strong> descubrir y
            conectar impresoras térmicas ESC/POS cercanas y mantener activa la estación de impresión cuando el usuario la
            habilita en Android. En Android 11 o inferior, el sistema solicita ubicación únicamente para escanear
            impresoras BLE cercanas y nunca se envía ubicación GPS a nuestros servidores.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2>Proveedores y servicios externos reales</h2>
        <p>
          No vendemos datos personales ni integramos SDKs de publicidad o analítica conductual de terceros. Para operar
          el servicio utilizamos únicamente infraestructura técnica necesaria:
        </p>
        <ul>
          <li>
            <strong>Supabase:</strong> autenticación, base de datos PostgreSQL, sincronización en tiempo real y
            almacenamiento privado de comprobantes con cifrado en tránsito (HTTPS/TLS).
          </li>
          <li>
            <strong>Google OAuth:</strong> únicamente cuando el usuario elige iniciar sesión con Google.
          </li>
          <li>
            <strong>Expo Push Notification Service, Firebase Cloud Messaging (FCM) y APNs:</strong> entrega de
            notificaciones operativas cuando el usuario activa los avisos.
          </li>
          <li>
            <strong>Meta / WhatsApp Business Cloud API:</strong> sincronización de conversaciones y respuestas en
            sucursales que hayan vinculado voluntariamente su número de WhatsApp Business.
          </li>
          <li>
            <strong>Alojamiento web y almacenamiento de archivos (Vercel / Cloudflare R2):</strong> ejecución de la API
            de <code>www.yopido.shop</code> y entrega segura de archivos del catálogo y comprobantes.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2>Uso de WhatsApp y Meta</h2>
        <p>
          Cuando una sucursal enlaza su número de WhatsApp Business mediante Meta, guardamos los identificadores
          necesarios para operar la conexión y enviar o recibir mensajes relacionados con pedidos y atención al cliente.
          Los tokens se almacenan cifrados y se usan solo para prestar el servicio solicitado por la sucursal. No
          importamos la agenda del teléfono ni compartimos datos de Meta entre distintos restaurantes.
        </p>
      </section>

      <section className="space-y-3">
        <h2>Finalidades del tratamiento</h2>
        <ul>
          <li>Autenticar personal autorizado y controlar permisos por sucursal y turno.</li>
          <li>Procesar pedidos físicos, cobros, mesas, entregas, impresión de tickets y reportes de caja.</li>
          <li>Enviar notificaciones operativas y responder mensajes de clientes de cada restaurante.</li>
          <li>Proteger la plataforma contra abuso, errores, accesos no autorizados y fraude.</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2>Conservación y eliminación de cuenta y datos</h2>
        <p>
          Conservamos la información mientras sea necesaria para operar la cuenta, cumplir obligaciones legales,
          contables o fiscales del comercio y resolver incidencias de seguridad. Al eliminar un restaurante, los datos exclusivos se retiran de los sistemas activos. Los registros fiscales necesarios quedan con acceso restringido y las copias de seguridad caducan según los plazos del proveedor. Los datos compartidos con otros comercios o terceros se tratan según sus propias obligaciones.
        </p>
        <p>
          Puedes solicitar o ejecutar la eliminación de tu cuenta desde la app en{" "}
          <strong>Mi cuenta &rarr; Eliminar mi cuenta</strong> o sin reinstalar la app siguiendo las instrucciones en{" "}
          <Link className="font-bold text-[var(--primary)] underline" href="/eliminar-cuenta">
            www.yopido.shop/eliminar-cuenta
          </Link>
          . Para solicitudes vinculadas a integraciones de Meta, también sigue disponible{" "}
          <Link className="font-bold text-[var(--primary)] underline" href="/meta/data-deletion">
            /meta/data-deletion
          </Link>
          .
        </p>
      </section>

      <section className="space-y-3">
        <h2>Contacto y soporte</h2>
        <p>
          Para consultas sobre privacidad, derechos de acceso, corrección o eliminación de datos, escribe a{" "}
          <a className="font-bold text-[var(--primary)] underline" href="mailto:yopido.shop@gmail.com">
            yopido.shop@gmail.com
          </a>{" "}
          o visita{" "}
          <Link className="font-bold text-[var(--primary)] underline" href="/soporte">
            www.yopido.shop/soporte
          </Link>
          .
        </p>
      </section>
    </LegalPageShell>
  );
}
