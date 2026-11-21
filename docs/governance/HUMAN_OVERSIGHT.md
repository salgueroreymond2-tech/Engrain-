# Supervisión humana

## Decisiones reservadas a personas autorizadas

- Certificar el estado mecánico, confirmar una reparación o recomendar una acción crítica fuera de la evidencia disponible.
- Aceptar o rechazar una transferencia digital dentro de ENGRAIN.
- Conceder, revocar o ampliar acceso a vehículos y evidencias.
- Resolver alegaciones de fraude, responsabilidad o cumplimiento legal.
- Aprobar activación de DeepSeek, Cloudflare Clef u otro proveedor externo.

## Flujos

1. El usuario autorizado solicita análisis; el backend comprueba acceso antes de recuperar contexto.
2. El modelo o regla produce una recomendación de sólo lectura con limitaciones.
3. Decision Engine exige revisión humana en el flujo del vehículo. Trust Center permite a `SUPER_ADMIN` registrar una evaluación independiente en `AIHumanReview` (`ACCEPTED`, `REJECTED` o `ESCALATED`).
4. La revisión registra autor, fecha y fundamento y crea un `AuditLog`. No altera por sí misma la decisión o historial de origen.

## Escalamiento

Escalar cuando exista señal de prompt injection, datos insuficientes, conflicto entre fuente y salida, riesgo alto/crítico, proveedor externo no aprobado, posible divulgación no autorizada o cualquier efecto sobre una persona. La revisión debe usar evidencia y reglas de negocio, no aceptar automáticamente la recomendación de IA.
