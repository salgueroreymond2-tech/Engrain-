# Engrain Trust Engine: threat model

**Fecha:** 21 de noviembre de 2026
**Alcance:** backend Express/TypeScript, Prisma, Supabase PostgreSQL, private Supabase Storage, REST `/api/v1`, JWT and AI/RAG read paths. Frontend and provider infrastructure are outside this review.
**Método:** revisión de arquitectura, esquema Prisma, rutas/servicios, contratos y pruebas disponibles. Es un análisis técnico del MVP, no una auditoría formal, pentest ni evaluación legal.

## Límites de confianza y activos

- Activos: historial por VIN/vehículo, kilometrajes, identidades y organizaciones, permisos temporales, órdenes/mantenimientos, evidencias privadas, pasaportes compartibles, consultas externas, documentos RAG, sesiones JWT y auditoría.
- Actores: propietario, taller/mecánico, agencia/comprador, administrador de plataforma, proveedor externo y atacante con cuenta válida o acceso a credenciales.
- Límites: cliente → API; usuario → organización; principal autenticado → permiso por vehículo; API → Postgres/Supabase Storage; contexto autorizado → proveedor de IA; pasaporte compartido → datos públicos limitados.
- Requisito de datos vigente del proyecto: PostgreSQL/Supabase es la excepción aprobada en `AGENTS.md`. Esta implementación no crea una base adicional ni cambia a MySQL.

## Riesgos estimados

Probabilidad e impacto son estimaciones cualitativas para el MVP, no frecuencias medidas. El residual considera los controles actuales y la limitación documentada.

| ID | Amenaza / escenario | Prob. | Impacto | Controles existentes | Faltantes / límites | Residual |
| --- | --- | --- | --- | --- | --- | --- |
| T01 | Propietario y taller coluden para registrar trabajo ficticio | Media | Alto | Autor, organización, origen, fecha servidor/procedimiento, historial versionado, hashes, disputa, revisión independiente | No hay inspección física obligatoria, firma digital institucional ni verificación de que el trabajo ocurrió | Alto |
| T02 | Reparaciones o mantenimientos reales quedan fuera de Engrain | Alta | Alto | Respuesta `NOT_AVAILABLE`, períodos sin datos, advertencias explícitas y fuentes separadas | No existe integración que descubra trabajos no reportados; el catálogo no representa cobertura nacional | Alto |
| T03 | Usuario crea mantenimiento ficticio | Media | Alto | Procedencia `OWNER_DECLARED` / `WORKSHOP_RECORDED`, sesión y relación por vehículo, origen de taller restringido, historial append-only | Un taller autenticado también puede reportar información falsa; ser un miembro válido no demuestra el procedimiento | Alto |
| T04 | Factura/fotografía falsa o alterada | Media | Alto | MIME y firma básica de PDF/PNG/JPEG/WEBP, hash SHA-256 calculado en servidor, storage privado, duplicados como señales, revisión humana append-only | SHA-256 sólo fija una versión de bytes; no hay antivirus, OCR forense, detección de edición ni garantía de autenticidad | Alto |
| T05 | Manipulación o regresión de kilometraje | Media | Alto | Comparación cronológica anterior y posterior, bloqueo de fila por vehículo, actualización serializada, señales neutrales y lectura sólo vía mileage log | OBD puede estar alterado/incompleto; odómetros reemplazados requieren contexto/documentos | Medio-alto |
| T06 | Taller u operador usa identidad/organización falsa | Media | Alto | Membresía activa, tipo `WORKSHOP`, taller activo, permisos por recurso, verificación manual separada con expiración y revisión por SUPER_ADMIN | El proceso de verificación depende de evidencia y revisión humana fuera de banda, todavía no evaluado | Medio-alto |
| T07 | Usuario registra vehículo que no posee | Media | Alto | VIN único, actor y propiedad inicial guardada, acceso por propietario/grant, autorización por vehículo | No se consulta Registro Nacional automáticamente ni se demuestra propiedad legal; VIN puede copiarse | Medio-alto |
| T08 | Modificación/eliminación o corrupción de historial | Media | Crítico | Hashes de mantenimientos finalizados, versiones de corrección, rutas PUT/PATCH/DELETE protegidas, AuditLog, cadena por vehículo y trigger PostgreSQL que rechaza UPDATE/DELETE de la cadena | Un dueño/rol privilegiado de base puede deshabilitar trigger y rehacer la cadena; no existe ancla externa, WORM ni respaldo inmutable probado | Medio-alto |
| T09 | Duplicación de registros o reutilización de evidencia | Media | Medio-alto | Señales idempotentes por vehículo, huella del hash de evidencia, revisión humana | Repetición legítima de una factura no implica fraude; similitud del registro es heurística | Medio |
| T10 | Fuentes oficiales discrepan o no están disponibles | Alta | Alto | Adaptadores guardan fuente/fecha/estado, fuentes separadas, `MANUAL_REQUIRED`/`FAILED`, vigencia y discrepancia | No todas las instituciones tienen API autorizada; no se puede concluir “sin multas/gravámenes” ante ausencia | Medio-alto |
| T11 | Dato OBD2 incompleto, simulado o manipulado | Media | Alto | `recordSource`, `isSimulated`, procedencia/proveedor, medición bruta, diagnóstico de sólo lectura y ausencia de declaración de hardware no probado | Identidad del adaptador/ECU no autenticada por hardware; datos OBD no certifican condición actual | Alto |
| T12 | IA produce afirmación incorrecta o sin referencia | Media | Alto | RAG/citas validadas contra fuentes del servidor, inyección bloqueada, evidencia insuficiente, allowlist de herramientas, sólo lectura y supervisión humana | LLM probabilístico; detector de inyección por patrones no es completo; proveedor real no se considera confiable sin prueba/evaluación | Medio-alto |
| T13 | Acceso a vehículos ajenos o entre organizaciones | Media | Crítico | JWT/sesión activa, propiedad y grants, membresía, reautorización dentro de herramientas, 404 para recursos invisibles, auditoría y señal de acceso denegado | Cobertura depende de que cada módulo use la política común; pruebas reales por matriz de roles todavía requieren suite Supabase | Medio |
| T14 | Exposición de datos personales por informes, archivos o logs | Media | Crítico | Storage privado, enlaces firmados con TTL, auditoría de acceso, sanitización de campos sensibles del reporte, pasaporte minimizado, Trust Center sólo SUPER_ADMIN, no enviar PII/binarios a IA | Metadatos todavía contienen autor/organización para actores autorizados; no hay clasificación automatizada completa, antivirus ni evaluación legal/retención | Medio-alto |
| T15 | Informe/QR alterado, reenviado o consultado luego de revocación | Media | Alto | Token aleatorio, revocación, expiración, rate limit, acceso público filtrado, audit de vista y respuestas sin estado válido devuelven 404 | Un enlace válido puede copiarse mientras siga activo; no impide capturas ni copias externas del contenido | Medio |
| T16 | PDF RAG contiene prompt injection, malware o instrucciones engañosas | Media | Alto | Extracción y señal de inyección, exclusión/bloqueo de proveedor, contexto recuperado marcado no confiable, herramientas sólo lectura | Detector no es antivirus y puede no detectar contenido cifrado, imagen, codificación u ofuscación; no se cargan binarios genéricos de evidencia a RAG | Medio-alto |

## Controles prioritarios y amenazas residuales

1. Mantener la consulta de estado ligada a `vehicleService.accessFor`; aplicar esa política también a enlaces de evidencia, estudios, RAG y herramientas de agentes.
2. No aceptar de clientes `storageKey`, hash, identidad verificada ni estado de verificación. El servidor calcula hashes del binario que sube a storage privado.
3. Finalizar mediante hash; corregir con nueva versión; conservar la versión original; registrar intentos de modificación protegida.
4. Señales de kilometraje/duplicación/fuente se muestran como indicios pendientes de revisión. Ninguna clasifica culpabilidad.
5. La cadena de auditoría detecta alteraciones accidentales o de una cuenta de aplicación; por sí sola no prueba que el taller, archivo, vehículo o trabajo sea auténtico.
6. Operación pendiente: política de retención/borrado legal, escaneo antimalware, backups/restauración probados, alertas operativas y revisión independiente de permisos de producción.

## Afirmaciones que el sistema no debe hacer

- “Historial completo/limpio” cuando faltan datos.
- “Sin multas/gravámenes/accidentes” cuando la consulta no está disponible.
- “La factura es auténtica” sólo porque el hash coincide.
- “La reparación ocurrió correctamente” porque hay un registro o una factura.
- “Fraude cometido por X” por una regresión de odómetro, duplicado o fuente en conflicto.
- “Verificado independientemente” como certificación mecánica o legal.
