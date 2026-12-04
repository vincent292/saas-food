# WhatsApp: interfaz y comprobación de uso en apps

## Interfaz

La bandeja pasa de tres columnas y métricas permanentes a una lista de chats y una conversación amplia. Contacto, respuestas guardadas y actividad mensual se consultan en paneles laterales. El cálculo antiguo basado en envíos y una tarifa de referencia se sustituye por el consumo y la clasificación de entregas de Meta, como se describe abajo.

- Los chats del número conectado se muestran primero. El historial central anterior sigue disponible en el filtro correspondiente.
- En móvil se alterna entre la lista y la conversación mediante el botón de volver.
- Los mensajes se actualizan cada 15 segundos mientras la página está visible y al recuperar el foco. El texto en edición se conserva durante esas actualizaciones.
- La conversación se desplaza al último mensaje; leer mensajes anteriores no se interrumpe con cada actualización.
- La respuesta manual permite Enter para enviar y Mayús + Enter para salto de línea. Conserva el borrador ante errores, limpia el campo tras el éxito y pausa el bot de ese chat.
- Menú y ubicación muestran un estado pendiente para prevenir envíos repetidos durante la misma petición.
- Se distingue entre mensajes del bot, del equipo y de WhatsApp Business. La marca visual indica aceptación del envío, sin simular confirmaciones de lectura.
- La cabecera muestra «Atender yo» o «Reactivar bot» y el estado de atención correspondiente. Los contactos ajenos a la ventana de respuesta no presentan un envío habilitado que el servidor vaya a rechazar.

Comprobación visual de la versión publicada en Chrome: escritorio, visor iPhone SE de 375 × 667, panel de resumen, y cierre con Escape. La captura móvil motivó reducir la cabecera y retirar avisos repetidos.

## App POS de Yopido

Se revisó el cliente en `Desktop/yopido pos/saas-android` y el backend de este repositorio. La bandeja móvil llama a `/api/mobile/whatsapp` usando la sesión del usuario; no necesita copiar tokens de Meta al teléfono ni realizar un nuevo enlace. Se consulta de nuevo cada 30 segundos con la app activa y al volver al primer plano.

La pestaña está habilitada únicamente para el rol **cashier / caja**. El servidor aplica la misma restricción; un administrador de restaurante, superadmin o mesero no obtiene acceso a esa API por disponer de otro rol. Se mantuvo la política existente.

La consulta remota de Pruebas encontró **cero membresías activas de caja**. Para probar en el POS se necesita una cuenta de caja de esa sucursal y una versión instalada que incluya la bandeja. No se crearon usuarios ni se ampliaron permisos en esta revisión.

La API publicada respondió 401 sin sesión. Las pruebas verifican el acceso de caja, rechazo de otras sucursales y roles, respuesta sin configuración administrativa o facturación, y errores claros fuera de la ventana de 24 horas. La respuesta manual utiliza el token de la sucursal seleccionada, guarda el mensaje en la conversación correcta y deja el bot en atención humana. Reactivar el bot restaura el estado automático.

## WhatsApp Business del teléfono

La conexión existente de Pruebas continúa `connected`, con coexistencia activa, y la suscripción de la app conserva `messages` y `smb_message_echoes`, ambos v26.0, con el callback correcto. Las pruebas del webhook cubren que los ecos del teléfono se guarden como salientes humanos, pausen el bot y no extiendan la ventana de atención del cliente.

El titular aclaró que la respuesta de esta revisión fue enviada **desde el CRM**, no desde la app Business. En producción se observaron `crm_manual` y `crm_location`; no se recibió un eco `business_app` que permita afirmar que se completó una prueba desde el teléfono. No se diagnosticó un fallo de Meta por esa ausencia.

Queda pendiente responder desde la app Business del número terminado en 0785 al cliente de prueba y confirmar el eco y la pausa automática. La mensajería entrante, respuesta del bot y respuesta desde CRM sí cuentan con evidencia real, descrita también en `whatsapp-diagnostico-2026-11-03.md`.

## Validación y publicación

50 pruebas aprobadas de conexión, webhook, callbacks, API móvil, aislamiento por sucursal, respuesta manual y pausa/reactivación del bot. TypeScript, lint de los archivos cambiados y compilación de producción correctos.

Primera publicación de la nueva interfaz: `dpl_GjpQySjYaMCYL4kxWQc4dTmoLxta`. La versión final, con los ajustes de la revisión visual, quedó en producción **READY** como `dpl_FKTaEHdZ1h2Wa2Pe8U8qG8a5BMpZ`, alias `https://www.yopido.shop`.

## Consumo y alertas añadidos posteriormente

El titular solicitó recuperar la bolsa de 1.000 mensajes de servicio y mostrar advertencias cuando queden 100, al agotarse y cuando ya haya mensajes con cargo. Se añadieron esos avisos al resumen y, cuando corresponda, a la bandeja sin necesidad de abrir el resumen.

Se consultan `pricing_analytics` y `analytics` de la WABA con filtro por número, dimensiones `PHONE`, `COUNTRY`, `PRICING_CATEGORY` y `PRICING_TYPE`, y granularidad diaria dentro del mes actual. La bolsa usa la clasificación real `SERVICE` + `FREE_CUSTOMER_SERVICE`; `FREE_ENTRY_POINT` se muestra aparte. `REGULAR` permite distinguir servicio con cargo y el total de categorías con cargo. Un envío aceptado no se trata como una entrega facturada.

La consulta real de Pruebas devolvió 4 mensajes `SERVICE` + `FREE_CUSTOMER_SERVICE`, 4 enviados y 4 entregados. La consulta local exacta, limitada al mismo número, devolvió 2 recibidos y 4 enviados por Yopido: 996 de la bolsa disponibles y cero mensajes con cargo. Los recuentos locales no dependen de las 80 conversaciones visibles ni del límite de mensajes del historial; excluyen ecos `business_app` de los envíos API.

Meta rechazó `metric_types(["COST","VOLUME"])` con código 10/subcódigo 2388184: indica que COSTO no está disponible para negocios con facturación mediante un socio. La implementación reintenta con `VOLUME` y conserva los contadores reales; el importe queda **no disponible**, nunca cero supuesto ni una multiplicación por una tarifa sin confirmar. Para cuentas que sí devuelvan costo y moneda se muestra ese importe de estadísticas, sujeto a reconciliación con la factura. Si falta costo en una parte con cargo, no se presenta una suma parcial como total.

Los resultados se guardan durante 60 segundos en una caché privada del servidor, sin tokens. El resumen muestra la hora de consulta y advierte que Meta puede retrasar la actualización de sus estadísticas. Si la lectura falla, la bolsa queda sin sincronizar en vez de inventar un saldo.

Validación adicional: 55 pruebas aprobadas en total, incluidos los umbrales 899/900/999/1.000 y primer mensaje con cargo, separación de categorías y números, ausencia de moneda, costos parciales, restricción de COSTO y conteos fuera del historial visible. TypeScript, lint y compilación correctos. No se modificó el flujo para otros sectores: la consulta sobre reutilizar Embedded Signup se respondió únicamente con explicación.

Publicación de consumo y alertas: `dpl_B1nc4SZjtYeUYcE5EeqEPLyuuejG`, **READY**, alias de producción `https://www.yopido.shop`.

### Tarifa oficial y estimación de servicio

Se verificó la [documentación oficial de precios de Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing), actualizada el 30 de septiembre de 2026, y su hoja USD efectiva desde el 1 de octubre de 2026. Confirma una bolsa de 1.000 mensajes de servicio por número y mes; las entradas del cliente no consumen la bolsa. La fila «Rest of Latin America», columna «Service», indica USD 0,0113 para destinatarios de Bolivia.

El resumen añade **una estimación solo de servicio**, multiplicando exclusivamente las entregas `SERVICE` + `REGULAR` a `BO` posteriores a la entrada en vigor de esa tarifa. No suma plantillas ni cargos del proveedor, impuestos o conversión a bolivianos. Si aparece un mercado o fecha sin tarifa confirmada, la estimación queda no disponible en vez de presentar un total parcial. El importe real de Meta permanece separado y no se sustituye por esta estimación.

Se probaron 50 entregas con cargo = USD 0,565, exclusión de otras categorías y números, mercado/fecha desconocidos y cero entregas con cargo. Validación final: **56 pruebas aprobadas**, TypeScript, lint de los archivos cambiados y compilación de producción correctos.

Publicación final con estimación: `dpl_7KnwcXPQ86Vfp9FVQ3NURHpHhEzb`, **READY**, alias `https://www.yopido.shop` y `https://yopido.shop`.
