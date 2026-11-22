# Inventario de datos — Engrain Trust Center

Este inventario es operativo y debe revisarse antes de activar un proveedor externo o una nueva categoría de datos. No es un dictamen jurídico ni una certificación de residencia.

| Activo | Datos | Clasificación | Almacenamiento | Acceso | Destinatarios externos |
| --- | --- | --- | --- | --- | --- |
| Identidad y acceso | Nombre, email, hash de contraseña, hashes de sesión, rol | Restringido | PostgreSQL de Supabase | Titular, servicio de aplicación; soporte `SUPER_ADMIN` limitado | Ninguno |
| Historial técnico | VIN, placa, kilometraje, DTCs, mantenimientos, hashes de evidencia | Sensible | PostgreSQL de Supabase | Titular, grant vigente, `SUPER_ADMIN` | Sólo contexto técnico mínimo si se activa un proveedor de IA autorizado |
| Evidencia | Metadatos, SHA-256, nombre, MIME, tamaño; no binario en DB | Sensible | PostgreSQL de Supabase; binarios futuros en almacenamiento privado | Usuarios con acceso al registro | Nunca binarios ni `storageKey` |
| RAG | Texto autorizado, chunks, hashes, citas y hash de pregunta | Confidencial | PostgreSQL de Supabase | Solicitante autorizado, servicio; Trust Center minimizado para `SUPER_ADMIN` | DeepSeek sólo recibe extractos autorizados y filtrados, si se configura y aprueba |
| Decision Engine | Descripción acotada, contexto técnico autorizado, resultado y hash | Confidencial | PostgreSQL de Supabase | Solicitante con acceso vehicular; Trust Center para `SUPER_ADMIN` | Cloudflare Workers AI Clef sólo recibe contexto técnico mínimo, si se configura y aprueba |
| Trust Center | Registro de modelos, hashes de entrada/salida, flags, revisiones, riesgos y políticas | Confidencial | PostgreSQL de Supabase | Sólo `SUPER_ADMIN` | Ninguno |

## Vehicle Triage

Reporte técnico, kilometraje declarado, DTC, síntomas, origen, clasificación/probabilidades, alertas, hash y revisiones se almacenan en Supabase PostgreSQL (`VehicleTriageEvaluation`, `AIDecisionLog`, `AIHumanReview`). Acceden el reportante, titular/grant autorizado, organización de taller vinculada y servicio según permisos. Trust Center muestra sólo metadatos minimizados a `SUPER_ADMIN`.

TypeSafe/Jev sólo recibe texto minimizado cuando `JEV_PROVIDER=typesafe`, `JEV_MODE` permite una llamada real, existe credencial, `TYPESAFE_ENABLED=true` y el modelo está `ACTIVE`; el estado inicial es pendiente. El modo demo y `UNAVAILABLE` no hacen envíos externos. No se envían IDs, VIN, placa, identidad, organización, archivos, evidencia o historial completo. Se redactan patrones conocidos de nombre, correo, teléfono, VIN y placa; texto libre podría contener datos personales no detectados, por lo que requiere evaluación antes de habilitar el proveedor.

## Datos que no salen del sistema

- Contraseñas, JWT, refresh tokens, sesiones, secretos, credenciales de proveedor y llaves de cifrado.
- Nombres, correos, roles, grants, propietarios, IPs, `storageKey`, archivos binarios y snapshots privados.
- Evidencias originales, salvo una futura integración explícita, auditada y autorizada.

## Minimización y retención

Los logs de gobernanza guardan hashes, códigos de resultado, latencia, proveedor/modelo y flags; no conservan prompts ni respuestas completas. Los registros técnicos finalizados siguen la política de inmutabilidad/versionado del dominio. La política definitiva de retención, eliminación y respuesta a derechos de titulares requiere validación legal y de producto antes de producción.

La región de Supabase y la de cualquier proveedor externo deben documentarse en la configuración contractual efectiva antes de activar producción. El inventario de base se materializa en `DataInventory` y se consulta mediante `GET /api/v1/governance/data-inventory` por `SUPER_ADMIN`.
