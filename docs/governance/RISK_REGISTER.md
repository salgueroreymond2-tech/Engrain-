# Registro de riesgos de IA y datos

El registro base se sincroniza en `RiskRegistry`; este documento es la vista de gobernanza para revisión humana. Los estados no equivalen a aceptación legal o de seguridad de producción.

| Código | Riesgo | Severidad | Estado MVP | Mitigación |
| --- | --- | --- | --- | --- |
| `AI-PROMPT-INJECTION` | Texto malicioso intenta cambiar instrucciones o revelar secretos | Alta | Mitigando | Detección de patrones, exclusión de fuentes, bloqueo de proveedor externo ante señal de entrada y logs sin contenido en claro |
| `AI-UNAUTHORIZED-DISCLOSURE` | Exposición de historial de otro vehículo/organización | Crítica | Mitigando | JWT, sesiones activas, ownership/grants, membresía y `404` para recursos invisibles |
| `AI-EXTERNAL-PROVIDER` | Indisponibilidad, términos o residencia no evaluados de un tercero | Alta | Mitigando | Credenciales opcionales, timeout, fallback local, inventario y aprobación previa |
| `AI-OVERRELIANCE` | Usuario toma una recomendación como certificación | Alta | Mitigando | Limitaciones explícitas, revisión humana y prohibición de efectos de escritura |
| `AI-LOG-EXPOSURE` | Auditorías revelan prompts, PII o secretos | Media | Mitigando | Hashes/metadatos mínimos, vistas administrativas sin IPs ni respuestas completas |
| `AI-MODEL-DRIFT` | Cambio de proveedor/modo degrada calidad | Media | Abierto | Registro de modelo/versión, evaluación previa a activación y revisión periódica |

La persona responsable, fecha de revisión, riesgo residual y evidencia de cierre se completan por el equipo autorizado antes de producción. `GET /api/v1/governance/risks` proporciona la vista administrativa vigente.

## Riesgos del núcleo de confianza vehicular

Esta tabla amplía el registro de IA con fraude documental y abuso de recursos. Las probabilidades/impactos son estimaciones cualitativas del MVP; ningún riesgo se considera eliminado por el hash ni por el uso de IA.

| Código | Amenaza | Probabilidad | Impacto | Controles vigentes | Falta / riesgo residual | Estado |
| --- | --- | --- | --- | --- | --- | --- |
| `TRUST-COLLUSION` | Colusión propietario/taller | Media | Alto | Autor, fuente, organización, grant, hash final, disputa y review separado | No se verifica ejecución física; residual alto | Parcial |
| `TRUST-MISSING-SERVICE` | Trabajo real no registrado | Alta | Alto | Vacíos documentales y `NOT_AVAILABLE` | No hay cobertura de todos los talleres; residual alto | Pendiente estructural |
| `TRUST-FICTITIOUS-RECORD` | Mantenimiento inventado | Media | Alto | Origen no modificable por cliente, rol/grant de taller, auditoría | Cuenta válida puede mentir; residual alto | Parcial |
| `TRUST-FALSE-EVIDENCE` | Factura/foto falsa | Media | Alto | Firma mágica, SHA-256 server-side, storage privado, duplicados y revisión | No antivirus ni autenticación de emisor; residual alto | Parcial |
| `TRUST-ODOMETER` | Manipulación/corrección de odómetro | Media | Alto | Comparación cronológica bilateral, serialización por vehículo, señal neutral | OBD/odómetro no autenticados; residual medio-alto | Parcial |
| `TRUST-WORKSHOP-ID` | Taller/identidad falsa | Media | Alto | Membership, organización WORKSHOP, verificación con expiración/revisor distinto | Revisión humana manual; residual medio-alto | Parcial |
| `TRUST-VEHICLE-CLAIM` | Registrar vehículo ajeno | Media | Alto | VIN único, ownership y grants por recurso | Sin consulta registral automática ni prueba legal; residual medio-alto | Parcial |
| `TRUST-TAMPERING` | Alterar o borrar historial | Media | Crítico | Finalización hasheada, versiones, endpoint de rechazo, cadena append-only/trigger | Administrador DB puede reescribir cadena; no hay ancla WORM | Parcial |
| `TRUST-DUPLICATE` | Registro/evidencia repetidos | Media | Medio-alto | Fingerprint idempotente y señales | Heurística puede señalar cargas legítimas; residual medio | Parcial |
| `TRUST-SOURCE-DISAGREEMENT` | Fuentes oficiales inconsistentes | Alta | Alto | Observaciones separadas, fecha, estado y alerta | APIs/convenios no disponibles para todo proveedor | Parcial |
| `TRUST-OBD-MANIPULATION` | OBD incompleto o alterado | Media | Alto | Raw values/procedencia y bandera SIMULATED; sólo lectura | No hay autenticación hardware ni ECU; residual alto | Pendiente de hardware |
| `TRUST-AI-CLAIM` | IA afirma sin sustento | Media | Alto | RAG citations, validador, prompt injection y modo fallback | LLM y detección de patrones requieren evaluación continua; residual medio-alto | Parcial |
| `TRUST-IDOR` | Acceso a vehículo ajeno | Media | Crítico | JWT, grants/membership, 404, reautorización en herramienta y logs | Verificar cobertura de todas las rutas/módulos en suite DB | Mitigando |
| `TRUST-PRIVACY` | Exposición de datos personales | Media | Crítico | Minimización, signed URLs, storage privado, pasaporte filtrado | Antivirus/retención y evaluación legal pendientes | Parcial |
| `TRUST-PASSPORT-LINK` | Enlace/QR filtrado o usado tras revocación | Media | Alto | Aleatoriedad, expiración, revocación, rate limit y auditoría | Copias fuera del sistema no revocables | Parcial |
| `TRUST-RAG-DOCUMENT` | Prompt injection/malware en documento | Media | Alto | Filtro RAG y bloqueo proveedor, contexto no confiable, tools read-only | No antivirus y patrón no cubre ofuscación/imagen | Parcial |

Consultar la evaluación detallada, supuestos, controles y límites en `docs/security/THREAT_MODEL.md`, `FRAUD_RISKS.md` y `TRUST_CONTROLS.md`. Las tareas de revisión formal/operativa deben asignarse antes del despliegue.

## Riesgos del triage con modelo de decisión (22 de noviembre de 2026)

| Riesgo | Probabilidad | Impacto | Controles aplicados | Residual / estado |
| --- | --- | --- | --- | --- |
| Clasificación de Jev interpretada como diagnóstico o seguridad | Media, cualitativa | Crítico | Revisión humana, limitaciones explícitas, probabilidades preservadas, sin autorización física | Puede equivocarse con confianza alta; requiere evaluación empírica y profesional. Parcial. |
| Síntoma crítico rebajado por urgencia baja | Media | Crítico | Reglas independientes para frenos, dirección, fuego y sobrecalentamiento | Detector textual no cubre todos los casos ni sustituye a un técnico. Parcial. |
| Datos personales o prompt injection enviados al proveedor | Media | Alto | Autorización, redacción PII, bloqueo de inyección/SIMULATED, clave de servidor, modelo PENDING_REVIEW | Datos personales no estructurados pueden no detectarse; proveedor pendiente. Parcial. |
| Timeout, 429 o solicitud duplicada | Media | Medio | Una llamada, timeout, reintentos SDK desactivados, snapshot y fallback | Fallback no sustituye a revisión; costo real no medido. Parcial. |
| Resultado local confundido con respuesta real de Jev | Media | Alto | Contrato con `execution.mode/provider/isSimulated`, `model` y métricas Jev nulas en demo, etiqueta explícita, modos `real`/`demo`/`auto`, `UNAVAILABLE` sin sustitución silenciosa | El cliente puede ignorar las etiquetas; requiere integración frontend y pruebas de usabilidad. Parcial. |
| Clave configurada se confunde con conexión funcional | Media | Medio | `/ai/jev/status` dice `NOT_CHECKED` hasta una llamada real observada; no expone clave | El estado de conexión se mantiene sólo en memoria por proceso y puede perderse al reiniciar. Parcial. |
| Revisión sobrescribe salida inicial | Baja | Alto | Salida original persistida; revisiones añadidas a AIHumanReview/AuditLog | Administrador de BD puede reescribir; no hay ancla WORM externa. Parcial. |

Probabilidades cualitativas, no estadísticas. La conexión real queda pendiente de credencial y modelo aprobado; fallback local nunca se presenta como Jev.

## Riesgos de Service Verification (21 de noviembre de 2026)

| Riesgo | Probabilidad estimada | Impacto | Controles aplicados | Riesgo residual / estado |
| --- | --- | --- | --- | --- |
| Colusión entre propietario y taller / servicio inexistente | Media | Alto | Autor y organización persistidos; dueño sólo confirma recepción; inspección exige actor/organización diferente, verificación del taller, grant vigente y evidencia propia | Una coalición de terceros puede presentar información falsa; sin acceso a la ejecución física no hay prueba concluyente. Parcial. |
| Facturas o imágenes repetidas, incluso entre vehículos | Media | Alto | SHA-256 de servidor, detección global por bytes, señales neutrales y revisión humana | Bytes iguales señalan reutilización; no determinan falsedad. Formatos transformados evaden el hash exacto. Parcial. |
| Kilometraje o fechas inconsistentes | Media | Alto | Comparación determinista con lecturas cronológicas y fechas de registro/procedimiento | Cambios de odómetro, error humano o zona horaria requieren contexto. Parcial. |
| Auto-verificación / identidad falsa de taller | Media | Alto | Membresía, grant de servicio, identidad manual vigente y bloqueo por organización/autores iguales | La validación institucional es manual y no elimina la suplantación. Parcial. |
| Reclamación o corrección altera historia previa | Baja | Alto | Verificaciones y relaciones a evidencias append-only, original no se reemplaza, correcciones versionadas y auditadas | Administrador de base privilegiado podría intervenir tablas; no existe ancla WORM externa. Mitigado en API, parcial a nivel operativo. |
| Sobreconfianza en sello, IA o estado de inspección | Media | Alto | Estados separados, limitaciones en expediente/pasaporte/RAG, IA sólo como sugerencia si registro de modelo está ACTIVE | Usuario puede interpretar mal la evidencia; requiere revisión humana continua. Parcial. |
| Modelo externo o documento manipulado | Media | Alto | Contexto mínimo, análisis bloqueado ante prompt injection o modelo no aprobado, logs con hashes/metadatos, herramientas read-only | Filtros de patrones no detectan toda ofuscación; DeepSeek sigue pendiente de habilitación gobernada. Parcial. |

Probabilidades cualitativas, no derivadas de estadísticas de producción. Ninguna mitigación confirma que un mantenimiento ocurrió.

## History Coverage & Gap Detector (22 de noviembre de 2026)

| Riesgo | Probabilidad | Impacto | Controles | Residual |
| --- | --- | --- | --- | --- |
| Vacío interpretado como mantenimiento no realizado/fraude | Media | Alto | `UNKNOWN_HISTORY`, mensajes neutrales, anclas temporales y limitación explícita | El lector puede ignorarla. Parcial. |
| Intervalo no aplicable tratado como recomendación OEM | Media | Alto | Fuente revisada o `OWNER_CUSTOM`; no se inventan intervalos | Catálogo OEM aún sin poblar; fuente puede caducar. Parcial. |
| Declaración/hash confundidos con verificación independiente | Media | Alto | Procedencia, evidencia e integridad separados; el flujo no crea inspección | Hash no prueba autenticidad. Parcial. |
| Exposición de vehículo o sección no seleccionada | Baja | Alto | JWT, permiso por recurso, token vigente y sección compartida explícita en VehicleStudy | Enlaces estándar exponen las secciones que fueron autorizadas. Parcial. |
| Cronología errónea por importación u odómetro | Media | Alto | Fechas separadas, reglas neutrales, revisión/disputa append-only | Requiere contexto humano. Parcial. |

Cobertura Engrain no garantiza historial completo ni condición mecánica. Migración aún pendiente en Supabase.
