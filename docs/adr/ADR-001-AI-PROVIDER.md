# ADR-001: Proveedores de IA con fallback local y registro obligatorio

**Estado:** Aceptado para MVP — 21 de noviembre de 2026.

## Decisión

ENGRAIN usa adaptadores desacoplados. `RuleBasedDecisionProvider` y evidencia local son el comportamiento seguro por defecto. DeepSeek y Cloudflare Workers AI Clef permanecen opcionales, con credenciales sólo de servidor, timeout, fallback y registro en `AIModelRegistry`/`AIDecisionLog`.

## Adición — Jev para Vehicle Triage (22 de noviembre de 2026)

Jev complementa DeepSeek: el SDK oficial `@typesafe-ai/sdk` y `jev-latest` clasifican reportes con respuestas tipadas. DeepSeek sigue a cargo de explicaciones conversacionales/RAG. Jev se registra como `TYPESAFE`, versión `provider-version-not-disclosed`, y queda `PENDING_REVIEW`. La API key sola no habilita la llamada externa: también se requiere aprobación `ACTIVE` en Trust Center.

El SDK usa reintentos cero y timeout por llamada. Sólo recibe texto minimizado del reporte, kilometraje declarado, tipo de vehículo, síntomas y DTCs después de autorización. No recibe VIN, placa, identificadores, documentos, grants ni historial. Reportes simulados y señales de inyección se resuelven localmente.

## Consecuencias

No se depende de un proveedor externo para la demo y no se simula una respuesta externa cuando faltan credenciales. Antes de activar un tercero debe evaluarse seguridad, contrato, residencia, minimización y modelo/versión. Se conserva más trabajo de integración, pero se reduce exposición y dependencia.
