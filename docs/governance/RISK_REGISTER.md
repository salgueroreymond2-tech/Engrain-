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
