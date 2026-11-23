# Seguridad

## Engrain Trust Center

- `AIModelRegistry`, `AIDecisionLog`, `AIHumanReview`, riesgos, inventario y políticas viven en PostgreSQL/Supabase; no se agrega una base de datos de IA adicional.
- Los logs conservan hashes y metadatos mínimos. Las respuestas administrativas omiten prompts, salidas completas, IPs, secretos, binarios y `storageKey`.
- Trust Center exige JWT y `SUPER_ADMIN`. Consultar modelos, logs, riesgos, inventario, políticas y auditorías crea un `AuditLog`; el único `POST` crea una revisión humana aditiva.
- Las señales de prompt injection en la entrada de Decision Engine bloquean la invocación de Clef. RAG trata preguntas y fuentes como datos no confiables y no llama a DeepSeek cuando la pregunta contiene señales.
- La IA carece de rutas y herramientas para eliminar evidencias, cambiar historial, diagnósticos, mantenimientos, grants, sesiones o transferencias. Las FKs de gobernanza sólo enlazan para auditoría.

## Engrain Decision Engine

- Toda solicitud de decisión valida JWT y acceso actual al vehículo antes de leer diagnósticos, kilometrajes o mantenimientos; una persona sin relación recibe `404` y no descubre el recurso.
- Los controles no delegables son deterministas: permisos, revisión humana obligatoria e inconsistencias matemáticas de kilometraje. Una señal histórica no atribuye intención ni fraude.
- `CLOUDFLARE_WORKERS_AI_TOKEN` y `CLOUDFLARE_ACCOUNT_ID` son secretos exclusivos del servidor. El proveedor recibe únicamente contexto técnico autorizado y acotado; nunca identidades, sesiones, grants ni claves de almacenamiento.
- `DecisionRecord` almacena hash SHA-256 del input, proveedor, modelo, latencia, fallback y versión de política. `DECISION_REQUESTED` y `DECISION_REVIEWED` quedan en `AuditLog`; no existe borrado ni edición ordinaria.
- Las descripciones y extractos documentales se tratan como datos no confiables, no como instrucciones. El adaptador prohíbe al modelo seguir instrucciones incluidas en el estado y una respuesta nunca concede capacidades de escritura.

## Engrain RAG

- Toda ingesta y recuperación RAG verifica JWT y, antes de leer contexto, alcance de plataforma, membresía organizacional o acceso vigente al vehículo.
- Los documentos se consideran datos no confiables como instrucciones. Se detectan y excluyen de contexto intentos de sobrescribir instrucciones, revelar secretos, personificar roles o ejecutar herramientas; el sistema conserva el conteo filtrado, no ejecuta el contenido.
- Las respuestas guardan citas y el log de consulta conserva hash de la pregunta, proveedor, conteos y latencia; no hay endpoint RAG que modifique historial técnico.
- `DEEPSEEK_API_KEY` es exclusivamente servidor. DeepSeek recibe solamente extractos autorizados y filtrados; sin clave o ante error se utiliza `LOCAL_EVIDENCE`.

## Engrain AI Agents

- `POST /ai/chat` exige JWT, sesión activa y permiso vigente sobre el vehículo indicado; para el agente de taller exige rol admitido y membresía activa en una organización de tipo `WORKSHOP`.
- Cada herramienta tiene un esquema de argumentos Zod, una allowlist asociada al agente y vuelve a comprobar permisos antes de leer. No recibe SQL, Prisma, tokens, grants, binarios ni claves de almacenamiento del modelo.
- El vehículo se vincula desde el request autenticado, no desde un ID que el modelo pueda inventar. El taller sólo ve órdenes de sus organizaciones activas.
- VIN, placa, correo y teléfono se minimizan antes de enviar pregunta y extractos al proveedor; no se envían nombres de propietario, sesión, identidad, archivos ni `storageKey`. El texto recuperado se trata como dato no confiable y una señal de inyección bloquea DeepSeek.
- El modelo sólo puede proponer llamadas a herramientas registradas. El backend valida nombre, JSON y argumentos, ejecuta lecturas acotadas y limita llamadas, tokens de salida, contexto y rate.
- Las respuestas requieren claves de cita existentes en el resultado recuperado. Una cita desconocida o una conclusión absoluta sobre multas, gravámenes, reparaciones o estado mecánico se sustituye por una respuesta de evidencia insuficiente.
- El stream no entrega texto de modelo hasta validar respuesta y fuentes. `AIMessage` guarda el texto del usuario minimizado y la salida final; auditoría guarda herramientas, referencias, uso de tokens, errores y revisión humana, nunca razonamiento interno.
- El agente de investigación sólo lee estudios guardados y estados de adaptadores. No automatiza portales oficiales ni transforma `MANUAL_REQUIRED` en ausencia de multas, gravámenes o accidentes.

## Vehicle Triage

El triage exige JWT/sesión y verifica titularidad, grant de servicio, membresía y organización antes de guardar o consultar. Las herramientas de agentes revalidan permisos en ejecución. El reporte se guarda en Supabase; gobernanza registra hashes/metadatos, no texto crudo. Se minimiza texto antes de cualquier llamada externa; prompt injection y SIMULATED bloquean Jev. El modelo requiere ACTIVE en Trust Center además de credencial y bandera. Toda clasificación requiere revisión humana y nunca certifica mecánica o autoriza conducir.

## Controles incluidos

- Contraseñas con hash `bcrypt` (coste 12); nunca se devuelven por API.
- JWT de acceso de vida corta, refresh token rotatorio y sesión persistida con hash SHA-256 revocable.
- Validación de payload, parámetros y consultas con Zod.
- `helmet`, CORS explícito por variable de entorno y límites de JSON.
- Respuestas de error sin pila, credenciales ni detalles internos.
- Autorización por rol, membresía activa de organización, propiedad vigente y grants explícitos de vehículo.
- Rate limiting en registro, login y refresh por IP/ruta con respuesta de error uniforme `429`.
- `AuditLog` para registro, login, logout, creación/edición de vehículo, grants y vistas de pasaporte público.
- Socket.IO autentica el token antes de unir al usuario a su canal privado.
- Los enlaces de pasaporte usan tokens aleatorios URL-safe de 256 bits, expiración obligatoria, revocación auditada y rate limiting público por IP. La vista pública filtra identidad de propietarios, grants, snapshots, claves de almacenamiento y binarios de evidencia.
- La aceptación de una transferencia digital revoca grants y enlaces de pasaporte activos del dueño anterior; la transferencia no reemplaza un trámite legal.

## Reglas operativas

- Usar secretos aleatorios de al menos 32 caracteres para producción y rotarlos ante exposición.
- Configurar `CORS_ORIGIN` con dominios concretos; nunca usar `*` junto con credenciales.
- Servir siempre detrás de HTTPS en producción y fijar `NODE_ENV=production`.
- Tratar VIN, placas, evidencias, ubicación y diagnósticos como datos sensibles.
- Evidencias de consultas externas se guardan en bucket privado de Supabase Storage. El backend valida tipo/firma y tamaño, calcula SHA-256, conserva metadatos en PostgreSQL y genera enlaces firmados de cinco minutos tras autorizar cada descarga. Se requiere provisionar el bucket y configurar `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` sólo en backend. No hay análisis antivirus en este MVP; las firmas básicas no validan que el documento sea inocuo o auténtico. El almacenamiento binario general de `ServiceEvidence` sigue pendiente.
- Registrar auditoría de accesos al pasaporte, cambios de propiedad y descarga de evidencia antes de producción.
- Un taller no debe consultar vehículos por organización sin resolver un grant activo y no expirado para ese taller/organización.
- Configurar `PUBLIC_PASSPORT_URL` como URL HTTPS del frontend; el backend rechaza `localhost` cuando `NODE_ENV=production`.

## Límites del MVP

No se implementan todavía MFA, limitación de tasa distribuida ni análisis antivirus de archivos. El rate limiter actual es intencionalmente en memoria y debe migrar a Redis u otro almacén compartido antes de escalar horizontalmente.

## Dependencias auditadas

El 20 de noviembre de 2026 se ejecutó `npm audit --omit=dev --json` desde `backend/`.

- Zod se actualizó a `4.6.7`, eliminando el hallazgo de denegación de servicio asociado a Zod 3.
- Persisten **4 hallazgos altos** encadenados al CLI `prisma@6.19.3` (`@prisma/config`, `deepmerge-ts` y `effect`). La corrección disponible requiere migrar a `prisma@7.10.1`, un cambio mayor que debe probar generación, migraciones y conexión PostgreSQL en una tarea dedicada.
- No ejecutar `npm audit fix --force` durante la hackathon: podría alterar la configuración de Prisma y bloquear el flujo de datos. Antes de producción, la migración a Prisma 7 o superior es obligatoria.
