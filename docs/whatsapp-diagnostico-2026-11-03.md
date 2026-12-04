# Diagnóstico de WhatsApp — 3 de noviembre de 2026

## Estado comprobado

- Meta Developers muestra la app `singup` (`1662509072328237`) como **Publicada**, sin acciones requeridas en su panel. Business Suite muestra el portfolio `1666620831732403` verificado como proveedor de tecnología. Los bloqueos de octubre no deben asumirse como el estado actual.
- El restaurante **Pruebas** (`a9b24a2e-17ba-4f94-a3e1-30b7778324fd`, slug `prueba-1`) está activo.
- Antes del nuevo enlace, `restaurant_whatsapp_connections` estaba vacía. La sesión iniciada hoy a las 11:33 de Bolivia quedó sin consumir. El titular confirmó que Meta mostró **Finalizado**. Esto sitúa el fallo inicial antes de que el servidor complete el enlace; no permite determinar cuál de los dos callbacks del navegador se perdió.
- La suscripción de la app a `whatsapp_business_account` está activa, con `messages` y `smb_message_echoes` en v26.0 y el callback correcto de Supabase.
- El webhook respondió al desafío con HTTP 200, rechazó un evento vacío sin firma con 401 y aceptó el mismo evento vacío firmado con 200 (`saved: 0`). Estas comprobaciones no enviaron mensajes ni crearon conversaciones o pedidos.
- Antes de repetir el enlace, los mensajes guardados más recientes eran del 17 de septiembre, hora de Bolivia. La prueba real posterior se describe abajo.
- El token central de `.env.local` es inválido: Graph devuelve código 190 y explica que la app correspondiente fue eliminada. Esto es independiente del token cifrado que debe guardar cada sucursal al enlazarse.
- Vercel confirmó los mismos identificadores públicos de app y configuración. Sus variables sensibles se descargan como marcadores redactados: no se pueden comparar con los secretos locales ni usar para verificar la validez del token de producción. Los archivos temporales se eliminaron. No se modificaron secretos ni claves de cifrado.

## Corrección

- Se conserva Embedded Signup v4 y coexistencia.
- Si llega el código del SDK, se espera brevemente el aviso del popup. Si ese aviso no llega, el servidor consulta las cuentas que Meta autorizó y solo continúa si identifica un único número elegible. Rechaza cuentas ausentes, múltiples números, permisos inválidos y paginación que impida comprobar la selección completa.
- Se admite finalización con solo WABA y se verifica el número en Graph. Los eventos de orígenes ajenos a Meta se ignoran.
- Si Meta muestra finalización pero nunca llega el código, la pantalla informa que falta la autorización, en lugar de continuar esperando quince minutos.
- El CRM distingue el estado de la conexión de la sucursal del canal central configurado sin verificar. Incluye un enlace directo a Configuración → WhatsApp Business.

Validación: 45 pruebas de WhatsApp y callbacks aprobadas, TypeScript correcto, ESLint de los archivos modificados correcto y compilación de producción correcta. La primera compilación sin red falló al descargar Google Fonts; la compilación con acceso a la red se completó.

La corrección se publicó en producción con deployment `dpl_GDpCMNJk4CdiXqXmBTAXkNzxwz1y`, estado **READY**, alias `https://www.yopido.shop`. Inicio, login y privacidad respondieron HTTP 200. La ruta de configuración redirige al login cuando se consulta sin sesión, como corresponde.

## Enlace y mensaje reales confirmados

- El nuevo enlace se guardó a las **16:47:46 de Bolivia**: número terminado en **0785**, Phone Number ID `1316405528232620`, WABA `1089528166794496`, estado `connected`, coexistencia activa y sin error.
- El token cifrado pudo descifrarse con la clave existente. Graph confirmó autorización válida para la app correcta y permisos `whatsapp_business_management` y `whatsapp_business_messaging`. No declara fecha fija de expiración; sigue sujeto a revocación.
- Graph confirmó `is_on_biz_app: true`, `platform_type: CLOUD_API`, calidad `GREEN` y suscripción de la WABA a `singup` (`1662509072328237`).
- El titular envió `hola` desde otro número y confirmó la recepción de la respuesta. El webhook guardó el entrante a las **16:49:17.679** y el bot guardó su respuesta a las **16:49:21.539**, hora de Bolivia: aproximadamente cuatro segundos desde la recepción por el servidor y seis desde la marca de WhatsApp.
- Ambos mensajes pertenecen a la conversación `d045bf39-7e60-467c-adad-dbba2cc9bc68`, vinculada únicamente al restaurante Pruebas y al canal `1316405528232620`. Quedó en estado `browsing_menu`, intención `greeting`.
- La respuesta mostró el menú correcto de **Pruebas**, su enlace público y sus productos (Hamburguesa clásica y Café americano).

El enlace, la recepción del mensaje y la respuesta automática con el menú de la sucursal quedaron comprobados en producción. Sigue pendiente una aceptación completa de carrito, checkout, pago y pedido, y las pruebas de atención humana/coexistencia descritas en `whatsapp-business-coexistence.md`.
