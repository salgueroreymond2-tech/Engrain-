# Evaluación de IA

## Estado del MVP

El proveedor activo por defecto es determinista/local. Las pruebas automáticas verifican clasificación básica, información insuficiente, inconsistencia neutral de kilometraje, autorización vehicular, aislamiento y que el prompt injection bloquea el proveedor externo. No se declara una evaluación de precisión clínica o mecánica ni una prueba real de Clef/DeepSeek sin credenciales y conjunto de evaluación autorizado.

## Criterios antes de activar un proveedor externo

- Confirmar modelo, identificador, versión declarada y términos contractuales.
- Ejecutar un conjunto de casos sintéticos y autorizados separado por mecánica, electricidad, documentos, inconsistencia y evidencia insuficiente.
- Medir tasa de clasificación correcta frente a revisión humana, falsos positivos de inconsistencias, bloqueos de inyección, latencia, fallos y recurrencia de fallback.
- Verificar que no recibe PII, secretos, binarios o contexto no autorizado.
- Revisar idioma español, disclaimers, citas/RAG y ausencia de afirmaciones de certificación, fraude o autorización.
- Documentar criterios de aceptación, responsables, fecha, resultados y riesgos residuales en Trust Center antes de `ACTIVE`.

## Monitoreo

Revisar `AIDecisionLog`, `AIHumanReview`, `RiskRegistry` y `AuditLog` periódicamente. Un aumento de resultados bloqueados, fallbacks, revisiones rechazadas o alertas de privacidad debe pausar la activación del proveedor y abrir una revisión de riesgo.
