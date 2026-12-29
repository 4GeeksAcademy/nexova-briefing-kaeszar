# Backoffice API clients

## `inventory.ts`

Centraliza la comunicación del Backoffice con los endpoints `/inventory` de la API Nexova. Usa `fetchProtectedApi` para adjuntar la sesión almacenada por el sistema de autenticación y para mantener el comportamiento común de expiración de sesión y conexión.

Funciones exportadas:

- `getInventoryProducts()` — consulta productos y stock actual.
- `getInventoryOrders()` — consulta el historial unificado de entradas y salidas.
- `createInboundOrder(payload)` — registra una entrada de stock.
- `createOutboundOrder(payload)` — registra una salida de stock.

Las respuestas no exitosas se convierten en `Error` con el mensaje legible enviado por la API; si no hay mensaje utilizable, se informa el código HTTP. Las vistas deben capturar esos errores y mostrarlos al usuario.
Los errores HTTP son instancias de `InventoryApiError` y exponen su código en `status`.
