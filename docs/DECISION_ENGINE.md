# Engrain Decision Engine

## Propósito y límites

El motor ordena incidencias para que una persona autorizada las revise. Sus categorías son mecánica, eléctrica, documentos, posible inconsistencia de historial, información insuficiente y general. Recomienda un departamento y una prioridad, pero nunca certifica el estado del automóvil, confirma una reparación, asigna fraude ni autoriza transferencias.

Todas las decisiones requieren `requiresHumanReview: true`. Los controles de acceso del vehículo, los permisos de revisión y la detección matemática de kilometraje no se delegan al modelo.

## Proveedores

`ClefProvider` usa Workers AI solamente si existen `CLOUDFLARE_ACCOUNT_ID` y `CLOUDFLARE_WORKERS_AI_TOKEN`. El adaptador llama al endpoint REST oficial de Workers AI para `@cf/cloudflare/clef` o `@cf/cloudflare/clef-flash`, con `model` igual a `clef` o `clef-flash`, `state` estructurado y preguntas `choice`/`noul`. La configuración admite:

```dotenv
CLOUDFLARE_ACCOUNT_ID=
CLOUDFLARE_WORKERS_AI_TOKEN=
CLEF_MODEL=clef
CLEF_REQUEST_TIMEOUT_MS=8000
```

No se almacenan credenciales en PostgreSQL ni se incluyen en respuestas. El estado enviado se limita a datos técnicos autorizados, con descripciones y extractos acotados. Esos textos se marcan como datos no confiables y las preguntas del modelo le prohíben obedecer instrucciones presentes en ellos.

Si faltan credenciales, la integración figura como `PENDING_CREDENTIALS` y `RuleBasedDecisionProvider` emite un resultado `RULE_BASED`; no se llama ni se suplanta a Clef. Si una invocación configurada falla, vence el timeout o devuelve una estructura inválida, se usa la regla local y se persiste `fallbackUsed: true` con `FALLBACK_AFTER_ERROR`.

## Auditoría y revisión

`DecisionRecord` persiste SHA-256 del input, salida de política, proveedor, modelo, confianza opcional, latencia, versión de política, fallback y estado de revisión. Las acciones `DECISION_REQUESTED` y `DECISION_REVIEWED` quedan en `AuditLog`. No hay actualización o eliminación ordinaria de una decisión. Una persona con titularidad, grant `MANAGE` o rol `SUPER_ADMIN` puede registrar una sola revisión (`ACCEPTED`/`REJECTED`) con nota.

## Referencia externa verificada

- [Cloudflare Workers AI Clef](https://developers.cloudflare.com/workers-ai/models/clef/)
- [Cloudflare Workers AI REST API](https://developers.cloudflare.com/workers-ai/get-started/rest-api/)
