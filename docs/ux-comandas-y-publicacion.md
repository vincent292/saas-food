# Pedidos independientes y publicación

Estado verificado el 19 de noviembre de 2026. Esta actualización sustituye los estados de publicación pendientes documentados el 15 de noviembre.

## Flujo compartido iOS y Android

- Inicio explícito de pedido de mostrador o mediante escaneo de mesa. Cada pedido nuevo de mesa requiere identificarla nuevamente. No se conserva una mesa seleccionada después de enviar, guardar o reiniciar.
- Borradores independientes por usuario y sucursal, recuperación explícita y reescaneo para continuar un borrador de mesa. Un envío de resultado incierto conserva su identificador y bloquea duplicados.
- Mesas permite consultar las cuentas escaneadas hasta su cierre. El mesero usa QR por defecto. El dueño puede habilitar cobro/cierre dentro del turno y asignación; esto no concede acceso general a Caja.
- La app permite actualizar estados operativos; un QR bancario conserva su confirmación automática. Los tickets nativos omiten la metadata interna Usuario y mantienen el nombre del personal.

Los pedidos WhatsApp investigados W-776521D1 y W-B044C121 no tenían mesa asociada en la base de datos. Se encontró una selección persistente en el flujo POS y metadata interna impresa. No se modificaron pedidos históricos. El bot ahora aprovecha los datos ya recibidos, pide los faltantes y reconoce «A hora» como horario inmediato, evitando interpretarlo como nombre.

## Producción

- Migración `20261116030216_waiter_tables_and_collection_permissions.sql` aplicada al proyecto Yopido `pqtsiajwijcehiuwiupd`. Incluye escaneos, ciclo de visita, permisos del dueño y protección de cobros directos por meseros.
- Backend publicado en https://www.yopido.shop. Vercel confirmó READY para `dpl_Cs5sZSy9gHnz7H5hYiX216tkZYYQ`.
- Webhook `whatsapp-webhook` publicado el 19 de noviembre mediante el editor oficial de Supabase, usando la sesión existente de Yopido en Chrome. Después del despliegue se eliminó la marca de cambios pendientes y, tras recargar, Functions mostró «2 minutes ago», en lugar de «15 days ago». La CLI sigue autenticada en otra cuenta; no se crearon tokens ni se cambiaron credenciales.
- Sonda HTTP posterior: GET sin verificación devuelve 403; POST vacío sin firma devuelve 401 `invalid_signature`. Esto verifica disponibilidad y rechazo de solicitudes no firmadas, no una conversación completa con Meta.

## Entrega y validación

iOS 1.0.6, compilación 7, compilado Release, firma verificada e instalado/abierto en el iPhone de Vins. IPA en `dist/releases/1.0.6/` del repositorio móvil. Perfil Personal Team de prueba sin APNs; vence el 20 de noviembre de 2026 a las 11:35:55 de Bolivia. Android tiene los cambios compartidos y versionCode 7; no se generó un APK nuevo por indicación del usuario.

Tipado web y nativo aprobado. Registros: 36 pruebas unitarias nativas, 8 recorridos nuevos de interfaz, 8 regresiones de interfaz, 63 pruebas backend/bot y 28 regresiones de pagos aprobadas. La interfaz usa servicios simulados. No se crearon pedidos ni cobros reales para la validación; queda pendiente la aceptación del flujo con usuarios y dispositivos reales.

Comprobantes locales en `/tmp/yopido-ux6/`; las capturas del flujo están en `dist/ux/1.0.6/` del repositorio móvil. No se publicó en App Store ni se hizo commit/push de los cambios locales.
