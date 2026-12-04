# Mesas en POS y permisos del mesero

Implementación local en `saas-food` y `yopido-pos-mobile`.

## Uso

- La navegación inferior incluye **Mesas**, separada de **Nuevo pedido**, **Pedidos** y **Caja**.
- Caja y administración ven las mesas del salón; el mesero empieza en **Mis mesas** y ve las que escaneó dentro de su asignación.
- El escaneo se registra en servidor por usuario, restaurante y cuenta de mesa. Sobrevive al reinicio de la app. Una mesa escaneada sin cuenta se vincula cuando se abre su cuenta.
- Servir o pagar una comanda no elimina una cuenta abierta. Al cerrar la cuenta se eliminan sus registros de escaneo y desaparece de Mis mesas. Una visita posterior no recupera los escaneos de la anterior.
- Desde una mesa se puede consultar consumo y elegir **Nuevo pedido en [mesa]**. Si hay productos destinados a otro lugar, se confirma expresamente antes de moverlos. WhatsApp y mostrador quedan fuera de las cuentas de mesa.

## Permisos

- Por defecto el mesero solo puede crear pedidos QR y mostrar el pago bancario. No puede cobrar manualmente, cerrar cuentas, operar Caja, crear ventas de mostrador ni modificar permisos.
- Dueño/administrador y superadmin pueden activar **Cobrar y cerrar mesas** en Mesas. La política aplica a los meseros de esa sucursal.
- Con el permiso, el mesero puede cobrar efectivo y cerrar mesas dentro de su turno y asignación. No obtiene el rol de cajero ni acceso a sesiones de caja. Los QR continúan requiriendo confirmación del banco.
- La API y las funciones SQL verifican el permiso. Los cambios directos de pagos mediante Data API se rechazan para meseros: deben pasar por la operación atómica de cierre y cobro.

## Entrega y validación

Aplicar `20261116030216_waiter_tables_and_collection_permissions.sql` antes de publicar el backend que consulta `waiter_table_scans`. Después actualizar la app móvil. No se han desplegado cambios ni modificado datos de producción en esta tarea.

Se verificaron los tipos de móvil y del código web sin artefactos de `outputs/`, las pruebas unitarias de móvil, las pruebas API y SQL de cuentas/permisos, y 16 pruebas de interfaz con datos simulados. Se revisaron capturas de la vista y cuentas, incluyendo pantallas pequeñas y tablet. La cámara física y los controles SwiftUI/Compose requieren validación en dispositivo; las pruebas de interfaz se ejecutaron en web.
