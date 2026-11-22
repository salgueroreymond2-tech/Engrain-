# ADR-002: IA recomendadora; decisiones humanas para efectos operativos

**Estado:** Aceptado para MVP — 21 de noviembre de 2026.

## Decisión

La IA clasifica y explica; no certifica condición mecánica, confirma reparaciones, determina fraude, concede acceso ni autoriza transferencias. Decision Engine marca revisión humana obligatoria y Trust Center permite registrar revisiones independientes sin modificar el registro fuente.

## Adición — Revisión de Vehicle Triage (22 de noviembre de 2026)

Las cuatro salidas de Jev (tipo de mantenimiento, distribución de urgencia, riesgo vial y probabilidad de remolque) son recomendaciones. Cada evaluación exige revisión humana; un administrador o mecánico de taller autorizado puede confirmar, corregir o escalarla. Las revisiones se anexan a `AIHumanReview`, preservan el resultado inicial y no sustituyen una inspección. Las reglas deterministas pueden activar alertas aunque Jev indique urgencia baja.

## Consecuencias

El sistema conserva utilidad de priorización para hackathon, pero no automatiza decisiones de alto impacto. La interfaz debe mostrar limitaciones y el equipo debe definir responsables y SLA de revisión antes de producción.
