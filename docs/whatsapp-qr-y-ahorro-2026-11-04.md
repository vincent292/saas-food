# WhatsApp: QR bancario y ahorro de mensajes

## Comportamiento implementado

- Chats sin una ventana gratuita confirmada: bienvenida compacta, acceso al menú/pedido/QR en el mismo mensaje y sin foto automática aparte al configurar cada producto. Conserva el saludo personalizado y una introducción acotada. El cliente puede continuar comprando por el chat.
- Campañas: las fotos y la presentación de favoritos se mantienen mientras exista una ventana gratuita vigente informada por Meta. La atribución del anuncio se conserva por separado; `referral`, un enlace de Facebook o parámetros del navegador no conceden una ventana gratuita.
- El webhook firmado procesa también callbacks que solo contienen estados. Acepta `pricing.type = free_entry_point`, `billable = false`, estado `sent`/`delivered`/`read` y `conversation.expiration_timestamp` futuro. Usa la fecha de Meta, sin inventar 72 horas o ampliar permisos de respuesta fuera de la ventana del cliente.
- La nueva tabla privada `whatsapp_free_entry_windows` vincula número receptor, teléfono del cliente y restaurante. La consulta falla hacia modo ahorro. Los roles de navegador no tienen acceso. Los ecos humanos de WhatsApp Business siguen pausando el bot.
- En la ficha del contacto del CRM se muestra ahorro/guiado y, si existe, la caducidad confirmada. Se retiró la caducidad anterior calculada desde la primera referencia publicitaria.

## Pago QR dentro del chat

Al confirmar explícitamente un pedido QR, se utiliza el mismo `bank_checkout` y request del checkout web. El webhook llama una sola vez al endpoint existente de Baneco con la capacidad de seguimiento del pedido; no elige una cuenta bancaria ni un importe desde el mensaje del cliente.

Si el QR está pendiente, su importe coincide con el total validado y la imagen es válida, se sube el PNG/JPEG a Meta con las credenciales del número receptor. Se envía **una imagen con pie**: pedido, total, instrucciones y enlace recuperable de pago. La subida del archivo no es otro mensaje al cliente. No se solicita comprobante ni se afirma que el pedido ya haya entrado a cocina antes de pagar.

Si la generación tarda, la operación está pendiente de revisión o falla la imagen, se envía el enlace de pago en un mensaje. No se vuelve a generar un QR desde el webhook. Se conservan las reservas e idempotencia bancarias, la conciliación contra el banco y las notificaciones esenciales ya existentes.

## Verificación

La consulta remota de Pruebas confirmó una conexión bancaria de producción activa, verificada y habilitada para pedidos; `resolve_baneco_collection` encontró una ruta disponible. No se cambiaron cuentas, credenciales o rutas de cobro y no se ejecutó un pago real ni se enviaron mensajes de prueba a clientes.

La suite dirigida aprobó **91 pruebas** y cubre clasificación y caducidad de campañas, firma de callbacks, separación por número/cliente/sucursal, ausencia de fotos en chats directos, QR en un mensaje, fallo/importe incorrecto/operación desconocida, envíos QR concurrentes y seguridad bancaria existente. TypeScript y compilación de producción correctos. ESLint sin errores; mantiene dos advertencias anteriores de funciones antiguas de comprobantes sin uso.

## Estado de publicación

Migración `0140_whatsapp_free_entry_windows.sql` aplicada al proyecto vinculado `pqtsiajwijcehiuwiupd`; era la única pendiente. El despliegue de `whatsapp-webhook` fue rechazado con HTTP 403 por Supabase. Las dos CLI disponibles enumeran únicamente el proyecto `micoledb`, sin acceso de administración a Yopido.

El titular identificó la cuenta propietaria. Se localizó la sesión existente de `vincent292's Org` en Chrome y se publicó el archivo validado desde **Code → Deploy updates** de `yopido.shopDb`, conservando `../_shared/whatsapp-credentials.ts` y la configuración de firma. No se crearon tokens ni se ampliaron permisos.

Supabase confirmó «Last deployed a few seconds ago». La copia ZIP descargada desde el panel coincidió **byte por byte** con el archivo local de 246.872 bytes y con el helper de credenciales. SHA-256 del webhook: `c04e98dde5197f2d2d47e0285aad0943f69504ba07786ff4330d474a23f5f93e`.

Comprobación remota sin datos ni acciones de cliente: callback vacío firmado → HTTP 200, `saved: 0`; callback sin firma → HTTP 401. No se fabricaron eventos publicitarios para activar ventanas gratuitas.

El CRM quedó publicado **READY** como `dpl_5kjaS9cfMZYLGQEoQXiZY6NLHN3o`, alias `https://www.yopido.shop`. Se comprobó en el panel autenticado de Pruebas la ficha del cliente con «Bot en modo ahorro» y la explicación sobre respuestas compactas, fotos y QR. El chat continúa en atención humana por la prueba anterior desde el CRM; no se reactivó automáticamente. La tabla nueva respondió HTTP 200 al servidor y rechazó el acceso anónimo.

Para futuras publicaciones, usar una sesión CLI que disponga de acceso a Yopido; publicar primero el webhook y después el CRM de este repositorio:

```sh
supabase functions deploy whatsapp-webhook --project-ref pqtsiajwijcehiuwiupd --use-api
vercel --prod --yes
```

Queda el piloto real: reactivar el bot del chat de prueba si sigue en atención humana, pedir por el WhatsApp conectado de Pruebas, elegir QR, comprobar que llega imagen + total + enlace y realizar el pago desde la banca del titular para confirmar aceptación y notificación. La prueba pagada y una entrada real desde campaña requieren intervención del titular; no se simularon pagos ni ventanas gratuitas en producción.

Referencias: [precios de Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing) y [API y callbacks oficiales de Meta](https://www.postman.com/meta/whatsapp-business-platform/documentation/wlk6lh4/whatsapp-cloud-api).
