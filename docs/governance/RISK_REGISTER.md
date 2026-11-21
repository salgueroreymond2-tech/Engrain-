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
