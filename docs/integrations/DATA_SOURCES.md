# Procedencia y lectura responsable de datos externos

Cada consulta conserva en `VehicleExternalQuery` la placa normalizada, solicitante, proveedores elegidos, método, fecha y resultado. Cada fila en `VehicleExternalRecord` conserva proveedor, tipo, URL/referencia, payload, vigencia, estado e indicador `isSimulated`. `ExternalVerificationLog` y `AuditLog` registran las acciones.

Una fuente puede ser:

- `AUTHORIZED_API`: sólo para una interfaz expresamente autorizada por el proveedor.
- `MANUAL_PORTAL`: instrucción para que una persona autorizada consulte el sitio oficial; no significa que ENGRAIN haya obtenido datos.
- `MANUAL_DOCUMENT`: archivo PDF o imagen subido por usuario autorizado a bucket privado de Supabase Storage; el backend valida su firma básica y calcula el SHA-256 de los bytes. La ruta de lectura entrega un enlace firmado temporal tras verificar permisos.
- `MOCK`: datos ficticios de hackathon; siempre se devuelven con `isSimulated: true`.

La existencia, integridad de hash o disponibilidad de un documento no certifica que un trámite, inspección o reparación ocurrió realmente. La interfaz debe mostrar proveedor, fecha, método y limitaciones junto a cualquier resultado.
