# ADR-001: Proveedores de IA con fallback local y registro obligatorio

**Estado:** Aceptado para MVP — 21 de noviembre de 2026.

## Decisión

ENGRAIN usa adaptadores desacoplados. `RuleBasedDecisionProvider` y evidencia local son el comportamiento seguro por defecto. DeepSeek y Cloudflare Workers AI Clef permanecen opcionales, con credenciales sólo de servidor, timeout, fallback y registro en `AIModelRegistry`/`AIDecisionLog`.

## Consecuencias

No se depende de un proveedor externo para la demo y no se simula una respuesta externa cuando faltan credenciales. Antes de activar un tercero debe evaluarse seguridad, contrato, residencia, minimización y modelo/versión. Se conserva más trabajo de integración, pero se reduce exposición y dependencia.
