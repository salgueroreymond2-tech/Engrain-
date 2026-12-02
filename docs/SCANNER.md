# ENGRAIN Scanner

## Estado actual

La vista `/owner/diagnostics` integra un simulador local con conexión y desconexión simuladas, escenarios de DTC, sensores, respuesta vacía, sensor no soportado y pérdida de conexión. Todas las lecturas están identificadas como simuladas. La compatibilidad real de Toyota, Nissan, Hyundai, Kia, Honda, Suzuki y cualquier otro vehículo figura como **no probada**: modelo, año, mercado, adaptador, protocolo y sensores deben verificarse individualmente.

La [captura local](engrain8-scanner-demo.png) muestra el simulador con una cuenta y un vehículo ficticios de demostración.

No existe una conexión OBD2 real validada ni un perfil de adaptador incorporado. No se crean operaciones de escritura en el vehículo, borrado de códigos, programación o control de componentes. Una lectura y un DTC no certifican mecánica ni demuestran una reparación. Los vínculos a mantenimiento y AG-03 reutilizan las vistas existentes; en modo demo AG-03 consulta ejemplos locales etiquetados como simulados y no llama a un proveedor de IA.

## Guardado y autorización

El botón de guardado aparece para un vehículo marcado `isSimulated` fuera de la sesión demo local. La API `POST /vehicles/:id/diagnostics/simulations` vuelve a comprobar que el actor sea propietario actual o superadministrador, el vehículo esté marcado como simulación y el escenario sea válido. El servidor genera el diagnóstico, registra su origen `SIMULATED` y nunca actualiza el kilometraje ni crea un evento de kilometraje a partir de datos simulados. La clave UUID de idempotencia permite reintentar el mismo escenario; se usa un bloqueo transaccional sobre el vehículo en PostgreSQL. El historial existente se muestra con sus etiquetas de origen.

Las sesiones incompletas, respuestas vacías y conexión perdida son vistas previas locales, no se guardan. En el modo demo explícito se pueden guardar y compartir ejemplos ficticios en el almacenamiento local del navegador; no se envían al servidor y no existe garantía de durabilidad. En modo real, el guardado del simulador sólo se permite en vehículos marcados de demostración.

## Taller, compartición y retención

El propietario actual puede compartir un informe concreto con un taller activo y revocar ese permiso. El taller lo ve en **Diagnósticos compartidos** sólo con membresía activa y rol de mecánico o administrador; recibe el informe y sus mediciones y puede añadir observaciones profesionales, sin permiso general sobre el vehículo. Puede asociar una observación a una orden existente del mismo taller y vehículo; para crear órdenes o adjuntar evidencia siguen aplicando los permisos habituales del vehículo. La concesión, revocación y creación de observaciones se auditan, y la transferencia digital revoca permisos de informes. La revocación no elimina diagnósticos, observaciones, evidencias ni órdenes y no afecta permisos independientes ya otorgados sobre el vehículo. El dashboard conserva el acceso previo a vehículos autorizados. No se ha definido una política nueva de borrado o retención de scanner.

Las migraciones aditivas `20261127110000_diagnostic_shares` y `20261127130000_diagnostic_observations` fueron aplicadas a la base Supabase configurada. Una prueba contra PostgreSQL con datos ficticios revirtió sus cambios y verificó concesión, aislamiento de otro taller, observaciones, revocación y pérdida de propiedad. Para otro entorno deben aplicarse las migraciones antes de desplegar el backend.

## Arquitectura móvil y hardware

La capa experimental `frontend/src/services/obd/` prepara un transporte Web Bluetooth configurable y lecturas OBD2 de sólo consulta. No incluye UUID de fabricante, no está conectada al botón del simulador ni guarda lecturas físicas en la API. Exige un perfil BLE documentado y bloquea comandos fuera de una lista de lectura y configuración del adaptador; ante tiempo de espera, desbordamiento o error de envío invalida la conexión para evitar atribuir una respuesta tardía a otra lectura. Las pruebas usan dispositivos simulados, no hardware real. La lectura de múltiples unidades y ciertos formatos de respuesta aún no están implementados.

Como no hay cliente móvil, se recomienda evaluar Capacitor con el frontend React para compartir pantallas y la API existente; la implementación nativa y la selección de plugin quedan pendientes hasta conocer el adaptador. El contrato `backend/src/modules/diagnostics/obd.types.ts` y `PhysicalObdAdapter` son otro límite de integración. BLE y Bluetooth clásico son tecnologías distintas; Web Bluetooth no garantiza compatibilidad con adaptadores clásicos. El soporte del navegador y el contexto seguro también deben verificarse.

Antes de una prueba física: identificar modelo y firmware exactos del adaptador, si usa BLE o Bluetooth clásico, protocolos y servicios documentados por el fabricante, permisos del sistema operativo, vehículo/modelo/año/mercado y los PID que respondan. Probar sólo lectura con hardware autorizado, registrar errores y desconexiones y no marcar compatibilidad sin evidencias. No se inventan UUID GATT ni protocolos por marca. La conexión al vehículo y las pruebas de campo requieren revisión profesional y hardware real.

## IA

La explicación de texto libre permanece local por los controles de privacidad documentados en `SECURITY.md`; no se ha probado DeepSeek real. La inclusión futura de datos técnicos en un proveedor requiere autorización, minimización verificable, revisión de gobernanza y bloqueo ante señales de inyección.
