# Yopido Live Checkout

Live Checkout permite ordenar en el local y pagar mediante un QR de Banco Económico. El acceso se habilita por sucursal. El personal revisa el carrito y el cliente confirma el importe en su celular. Quien no inició sesión puede ingresar su correo o dejarlo vacío.

## Puesta en servicio

1. Aplicar `20261215230000_live_checkout.sql` en el proyecto que corresponde al despliegue. La configuración de Live Checkout queda desactivada por defecto.
2. Confirmar que la sucursal está activa, publicada, tiene coordenadas guardadas y admite cobros de Banco Económico en bolivianos.
3. En **Caja → Venta POS → Pedidos en vivo**, abrir la bandeja con un administrador de la sucursal. Ajustar el radio, zona horaria y hora de cierre. Activar la función y descargar el QR presencial.
4. Con caja abierta, escanear el QR desde un celular, validar ubicación y solicitar atención. En caja, enviar el importe y esperar la confirmación del cliente antes de generar el QR bancario.
5. Verificar que el QR se muestra en el celular, que la reserva sigue fuera de cocina mientras se concilia y que la confirmación bancaria activa un solo pedido. Comprobar inventario, caja e impresión según la configuración de la sucursal.

## Si el pedido se bloquea

- **PGRST205**. El despliegue está conectado a una base que todavía no tiene la migración visible en el esquema de la API.
- **La bandeja aparece desactivada**. Un administrador debe habilitar Live Checkout para esa sucursal.
- **No se puede generar el QR**. Confirmar que la caja está abierta y que Banco Económico está habilitado para esa sucursal.
- **Pago en verificación**. Usar **Verificar pago**. Un pago pendiente queda retenido para conciliación y caja puede solicitar su cancelación al banco.

## Reversión

Desactivar **Pedidos en vivo** desde la configuración de la sucursal. Los nuevos pedidos dejan de entrar. Las operaciones bancarias en curso siguen visibles para conciliación y el servidor continúa procesando confirmaciones. Conservar las tablas y las tareas programadas si se revierte el despliegue.

La prueba de navegador usa una API y eventos simulados. Las pruebas SQL ejecutan la migración en PGlite con dependencias del POS, Realtime y Cron simuladas. El QR presencial dinámico y el traspaso del carrito al canal web quedan pendientes.

## Producción

Live Checkout está habilitado para **Pruebas** (`prueba-1`). La API pública confirmó que la sucursal tiene Live Checkout habilitado y que una sesión sin validar queda fuera del flujo. En el despliegue se comprobó disponibilidad de Banco Económico y caja abierta. Las verificaciones de producción se hicieron sin iniciar un cobro.

El historial remoto registra la migración del catálogo de WhatsApp como `20261203005711`. El repositorio usa esa misma versión para que la CLI reconozca la migración ya aplicada. El SQL de WhatsApp se conserva.
