# Controles de confianza vehicular

## Modelo de procedencia

Los eventos mantienen vehículo, autor, organización opcional, fecha del procedimiento, fecha de registro en servidor, `RecordSource`, identidad declarada por el backend, evidencia asociada y versión. Las fuentes siguen siendo distintas: `OBD2_DEVICE`, `WORKSHOP_RECORDED`, `EVIDENCE_BACKED`, `OWNER_DECLARED` y `SIMULATED`.

Estados de comunicación del motor: `NOT_AVAILABLE`, `OWNER_DECLARED`, `WORKSHOP_RECORDED`, `EVIDENCE_BACKED`, `INDEPENDENTLY_VERIFIED`, `DISPUTED` y `SIMULATED`. Se asignan por registro, no como un score del vehículo. `INDEPENDENTLY_VERIFIED` requiere una revisión humana `SUPPORTED` por un SUPER_ADMIN distinto del cargador; su alcance es coherencia documental, no la ocurrencia o calidad del trabajo.

## Controles en backend

- **Autorización:** cada reporte/disputa/archivo vuelve a comprobar `vehicleService.accessFor`; registros de taller además exigen membresía activa de taller y grant del vehículo con permiso `SERVICE` o superior.
- **Procedencia:** el cliente no fija `identityStatus`, `storageKey`, tamaño ni SHA-256 en nuevas cargas. El backend calcula el hash, valida firma básica del contenido y coloca el archivo en Supabase Storage privado.
- **Integridad:** hash de mantenimientos finalizados, hashes server-side de archivos y `VehicleHistoryAudit` con secuencia, hash previo y digest actual. Trigger PostgreSQL rechaza UPDATE/DELETE ordinarios de `vehicle_history_audits`.
- **Corrección:** no hay mutación PUT/PATCH ni borrado ordinario de un mantenimiento; se crea una versión con `supersedesId`, razón y versión anterior conservada.
- **Disputas:** una disputa no cambia el dato señalado. Revisión y estado se auditan; resolución es administrativa.
- **Kilometraje:** comparación en ambos sentidos de fecha y escritura con lock PostgreSQL por vehículo; escritura no monotónica produce alerta neutral y no actualiza el kilometraje actual del vehículo.
- **Evidencia:** binarios no se devuelven en el reporte. `GET /evidences/:id/link` requiere autorización y genera URL firmada con TTL configurado; cada acceso deja `AuditLog`.
- **Identidad de taller:** solicitud por administrador del taller; aprobación/rechazo manual por SUPER_ADMIN distinto con caducidad. El registro previo no se reescribe si la identidad se verificó después.
- **Minimización:** el reporte no devuelve identidad ni contacto de propietarios previos. Campos externos con nombres, contacto o credenciales se filtran recursivamente.
- **IA/RAG:** sólo contexto autorizado, citas verificadas, sin herramienta de escritura. Documentos y preguntas se tratan como contenido no confiable; señales de inyección bloquean proveedor externo en RAG/agentes existentes.
- **Abuso:** rate limit de consulta del motor de confianza: 40 solicitudes por actor cada 15 minutos en memoria del proceso; archivos hasta 10 MB; consultas autorizadas se auditan.

## Límites de garantía

- Un hash prueba correspondencia de bytes frente a la versión hashada, no autenticidad, autoría o legitimidad del documento.
- Una cadena en la misma base permite hallar cortes/cambios, pero el propietario privilegiado de la base puede modificar la tabla, trigger y cadena. No es almacenamiento WORM ni ancla externa.
- La detección de malware, verificación institucional de firma, OCR forense, evaluación de llaves de producción y restauración de backups siguen pendientes.
- PostgreSQL/Supabase es la base elegida para el alcance actual del hackathon según `AGENTS.md`; no se añade MySQL.
