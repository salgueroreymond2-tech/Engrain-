# Gobernanza de IA

## Principios vinculantes del MVP

1. **Finalidad limitada:** IA sólo asiste con recuperación, explicación y clasificación; no opera vehículos ni modifica datos.
2. **Mínimo privilegio:** primero se verifica JWT, sesión, organización y acceso vehicular. El proveedor recibe únicamente el subconjunto técnico autorizado.
3. **Sólo lectura:** no hay herramientas de IA para borrar evidencias, editar historial, crear grants, revocar sesiones o autorizar transferencias.
4. **Trazabilidad:** `AIModelRegistry`, `AIDecisionLog`, `AIHumanReview` y `AuditLog` registran modelo, versión declarada, propósito, limitaciones, hashes, latencia y revisión.
5. **Supervisión humana:** los resultados del Decision Engine exigen revisión humana; ninguna salida es certificación mecánica, legal o de fraude.
6. **Minimización:** no se envían identidades, secretos ni binarios a proveedores externos. Los logs de gobernanza no guardan prompts ni respuestas completas.

## Vehicle Triage con TypeSafe/Jev

`TYPESAFE/jev-latest` se registra `PENDING_REVIEW`; no se declara una versión publicada. La llamada requiere bandera de entorno, credencial del servidor y estado `ACTIVE` aprobado en Trust Center. El SDK tiene reintentos deshabilitados; el timeout se registra. Los fallos activan fallback `RULE_BASED` identificado y pendiente de revisión.

Jev recibe sólo texto técnico minimizado, tipo de vehículo, kilometraje declarado, DTC y origen. No recibe IDs ni historial. `SIMULADOR` y señales de inyección bloquean la llamada. Se guardan proveedor/modelo, versión no declarada, latencia, tokens reportados, hashes, estado y flags; el log de gobernanza no guarda reporte ni respuesta completa.

Probabilidades y scores fraccionarios se conservan. Las reglas deterministas prevalecen y toda salida exige revisión humana. Jev no certifica mecánica, seguridad, reparación, culpa o remolque. DeepSeek no se invoca automáticamente.

## Control de proveedores

El endpoint administrativo `POST /api/v1/governance/models/:id/approval` permite a `SUPER_ADMIN` activar, suspender o retirar un modelo. Activar un modelo con procesamiento externo requiere confirmación explícita en el body; se registran el aprobador, fecha, estado y hash del motivo. Esto habilita una compuerta operativa y no declara aprobación jurídica, contractual ni de seguridad.

Los modelos locales `engrain-rules-v1` y `engrain-local-evidence-v1` están activos para el MVP. DeepSeek y Cloudflare Workers AI Clef se registran como `PENDING_REVIEW` hasta contar con credenciales, revisión de seguridad, términos aplicables, evaluación de transferencia y aprobación operativa. Cuando el proveedor no declara una versión granular, el registro dice `provider-version-not-disclosed`; no se inventa una.

Cada ejecución declara `toolAccessScope: READ_ONLY_AUTHORIZED_CONTEXT`, `authorizedContextOnly` y `personalDataMinimized`. La configuración de proveedores sólo vive en variables de entorno del servidor.

Los agentes reutilizan el registro de gobernanza: `deepseek-flash` se identifica con versión publicada `DeepSeek-V4.1-Flash-1017` y `deepseek-v4-pro` con `DeepSeek-V4-Pro-0813`. Los tool calls se validan con Zod y una allowlist por agente; el backend aplica de nuevo las autorizaciones antes de cada consulta. Los logs guardan nombres de herramientas, hashes, metadatos de modelo, uso de tokens, errores y referencias, sin persistir razonamiento interno.

## Prompt injection

Documentos recuperados, extractos y preguntas son datos no confiables. RAG filtra fuentes con señales de inyección. Decision Engine analiza descripción y extracto antes de llamar a Clef; si detecta una señal, bloquea el proveedor externo, usa la alternativa local sin capacidades de escritura y registra `BLOCKED` junto con flags, sin copiar el texto malicioso al log de gobernanza.

## Operación de Trust Center

Sólo `SUPER_ADMIN` consulta modelos, logs, riesgos, inventario, políticas, auditorías y crea revisiones de gobernanza. Las vistas se auditan y omiten IPs, prompts, respuestas completas y secretos. Este control administrativo no concede acceso a vehículos ni permite editar el historial técnico.
