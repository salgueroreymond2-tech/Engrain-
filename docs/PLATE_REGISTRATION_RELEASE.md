# Registro con placa y VIN pendiente

Estado: migración aplicada en Supabase y versión publicada en Railway el 30 de noviembre de 2026. La página móvil se comprobó en modo demo sin escribir en producción; queda pendiente que el usuario pruebe el registro con su cuenta real.

## Alcance

- Se acepta una placa o un VIN válido al crear el vehículo. La interfaz de propietario exige la placa y permite dejar el VIN pendiente; se mantiene compatibilidad con las integraciones que envían solo VIN.
- Un usuario con permiso `MANAGE` puede registrar una única vez el VIN pendiente. La placa y el VIN declarado no verifican titularidad. No se consulta automáticamente ninguna institución y no se crea un VIN ficticio.
- El índice único sigue impidiendo VIN duplicados; PostgreSQL admite múltiples valores `NULL`. Los pasaportes, estudios, catálogo y simulador contemplan el VIN ausente.

## Verificación

- Migración ensayada en PostgreSQL 17 local desde una base vacía y desde una copia restaurada del esquema `public` de producción.
- Registro por placa, adición posterior del VIN, rechazo de VIN duplicado y aislamiento de otro usuario probados por HTTP contra PostgreSQL local con usuarios ficticios.
- Registro y adición posterior del VIN probados en navegador móvil en modo demostración. Las pruebas de agentes y proveedores comprueban lógica y limitaciones, no una conexión real a instituciones.
- Antes de tocar producción se generó un respaldo lógico cifrado del esquema `public`, guardado en `backups/` (excluido de Git). Se autenticó y restauró en una base local protegida con UTF-8. El respaldo no incluye los objetos binarios de Storage ni todos los esquemas o configuraciones de Supabase.

## Recuperación

La migración solo elimina `NOT NULL` de `public.vehicles.vin` y conserva el índice único y los valores existentes. Una versión previa de la aplicación puede seguir leyendo vehículos que tengan VIN, pero no se debe volver a exigir `NOT NULL` mientras existan registros con VIN pendiente: PostgreSQL rechazará ese cambio. Para volver atrás, primero deshabilitar la creación sin VIN y revisar cómo conservar todos los registros pendientes; nunca sustituirlos por identificadores inventados ni descartarlos automáticamente.

El respaldo utiliza AES-256-GCM; su clave está protegida con Windows DPAPI para el usuario de Windows que lo creó (`key.dpapi`). La clave depende de esa cuenta y este equipo. El respaldo no es una copia externa independiente: debe incorporarse a una estrategia de respaldo que también cubra Storage, configuración y recuperación ante pérdida del equipo. Cualquier restauración a producción exige revisión y coordinación; no restaurar la copia automáticamente sobre datos más recientes.
