# Pruebas de seguridad — Engrain Trust Engine

**Fecha:** 21 de noviembre de 2026
**Alcance:** pruebas unitarias, API y de integración del backend; no equivale a pentest, auditoría independiente ni certificación.

## Escenarios cubiertos

| Escenario | Resultado | Evidencia / control comprobado |
| --- | --- | --- |
| Propietario intenta eliminar mantenimiento de taller | Aprobado | API rechaza el borrado; se conserva la fila y se registra intento/señal. |
| Taller intenta cambiar un registro finalizado | Aprobado | Corrección ordinaria devuelve conflicto; correcciones usan nueva versión. |
| Usuario intenta leer vehículo ajeno | Aprobado | Reautorización por recurso, respuesta no reveladora y señal de acceso denegado. |
| Kilometraje contradictorio o concurrente | Aprobado | Detección bilateral y escrituras serializadas; el valor conflictivo no sustituye el actual. |
| Factura/evidencia duplicada | Aprobado | Hash calculado por backend produce señal de duplicado, no una acusación. |
| Taller sin verificación | Aprobado | Se reporta como pendiente y no se presenta como verificado. |
| Pasaporte expirado/revocado | Aprobado | Cubierto por la suite de integración Passport existente (13 escenarios). |
| Historial vacío | Aprobado | El motor informa `NOT_AVAILABLE`; nunca emite estado “limpio”. |
| Proveedor oficial no disponible | Aprobado | Integraciones existentes conservan estado de no disponibilidad/manual. |
| IA sin fuentes / documento con prompt injection | Aprobado | Agentes/RAG responden con evidencia disponible o bloquean proveedor ante inyección; sólo lectura. |
| Dos actualizaciones simultáneas | Aprobado | Lock por vehículo protege la secuencia y la actualización del kilometraje. |
| Disputa y revisión humana | Aprobado | Apertura y revisión mantienen separado el dato histórico; revisor distinto. |
| Integridad de cadena | Aprobado | Se comprueba secuencia y hash en el escenario de integración focalizado. |

## Ejecuciones

- `npm run build`: aprobado en esta iteración.
- `npm test`: aprobado; 74 pruebas pasaron y 13 pruebas Supabase se omitieron por defecto.
- Suite Supabase completa, posterior al aislamiento del taller de prueba: 13/13 aprobadas. La regresión focalizada del escenario de procedencia pasó 1/1 (12 omitidos por filtro).
- La repetición inicial detectó que una ejecución previa había dejado verificado al taller demo; el escenario fue corregido para crear una organización aislada y la suite completa volvió a pasar.
- `prisma validate`: aprobado antes de aplicar la migración.
- `prisma migrate deploy`: migraciones `20261122090000_diagnostic_code_catalog` (no-op documentado) y `20261122100000_engrain_trust_engine` aplicadas a Supabase.
- `prisma generate`: no pudo reemplazar el query engine en Windows (`EPERM`) mientras los servidores Node activos mantienen el DLL abierto. No se detuvieron esos servidores; repetir en una ventana sin procesos Node. El cliente ya generado permitió compilar y ejecutar las pruebas.

## Límites de la verificación

Las pruebas usan cuentas, vehículos y evidencias de demostración. No prueban autenticidad de documentos, identidad legal, trabajo físico, hardware OBD, tolerancia a carga, antivirus, seguridad de infraestructura Supabase, restauración de backups ni cumplimiento legal. La cadena append-only usa un trigger en la misma base y no resiste a un administrador de base de datos capaz de cambiar el trigger o reconstruir tablas. El rate limit del Trust Engine vive en memoria del proceso y debe migrarse a un limitador compartido antes de escalar a varias instancias.
