# Revisión de CRM y pedidos — 15 de noviembre de 2026

Cambios en `saas-food` y en el proyecto relacionado `yopido-pos-mobile`.

- WhatsApp conserva el método de pago al retomar el cierre. Reutiliza nombre, factura, dirección, GPS y entrega ya resueltos; solicita solo lo que falta. Elegir recojo/delivery continúa el pedido con entrega inmediata por defecto y conserva una programación existente. El cliente todavía puede indicar fecha y hora o volver para cambiarla.
- Mientras espera GPS, el bot acepta y guarda campos de texto del cierre. Completar factura no vuelve a pedir un pago ya elegido. Volver permite cambiar ubicación o programación sin utilizar datos anteriores a la edición.
- El POS móvil permite a caja/administración avanzar de aceptado a preparación y listo aun con cocina habilitada. El reparto conserva su confirmación propia y las reglas de cobro antes de entregar siguen vigentes.
- Al completar una venta, se limpia la mesa seleccionada y caja vuelve a mostrador. Un mesero continúa en modo mesa y debe elegirla para su siguiente pedido.
- La etiqueta de una mesa solo se usa para pedidos de tipo mesa. Recojo, delivery y mostrador conservan su destino aunque llegue un `table_id` antiguo.
- La aprobación manual de QR queda bloqueada también en el endpoint. El CRM móvil conoce el método y requisito bancario del pedido vinculado y muestra su confirmación automática. El banco sigue siendo la autoridad para enviar el pedido a cocina.

## Hallazgo sobre «Mesa 1»

El webhook actual de WhatsApp crea pedidos con `table_id: null`, origen `phone_whatsapp` y tipo `pickup`/`delivery`. Las ventas POS usan otro RPC y las mesas requieren una selección explícita. No se reprodujo una asignación automática de WhatsApp a Mesa 1 ni se cambiaron pedidos históricos. Se corrigieron la persistencia del destino del POS y la presentación de mesas; queda pendiente contrastar un pedido afectado en la instalación usada por el usuario para confirmar la causa original.

## Verificación

- 92 pruebas seleccionadas del backend, bot, API móvil y pagos bancarios pasan; incluyen pruebas SQL de integración con PGlite.
- 28 pruebas unitarias de la app pasan; incluyen progresión de estados y etiquetas con una mesa residual.
- Tipos de app móvil y código web (sin `outputs/`) pasan.
- La comprobación general de tipos web incluye artefactos ajenos en `outputs/hackathon` y falla por sus imports y tipos.
- Una prueba anterior de `order-action-idempotency.test.mjs` exige el texto `status === "preparing"` en `src/app/admin/actions.ts`; ese archivo no fue modificado en esta revisión y esa aserción ya no coincide con su implementación actual.
- Se actualizaron las expectativas de UI existentes para los textos nuevos. No se ejecutó una prueba visual ni en dispositivo.

Los cambios son locales. Para probarlos con mensajes reales hace falta desplegar web y la función `whatsapp-webhook`, y actualizar la app POS. No se modificó el esquema de base de datos.
