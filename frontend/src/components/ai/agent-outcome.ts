const reasons: Record<string, string> = {
  INSUFFICIENT_PREVENTIVE_DATA: 'Falta un plan preventivo o una lectura válida de kilometraje para calcular vencimientos.',
  AI_MODEL_NOT_APPROVED: 'El modelo seleccionado no tenía aprobación para esa ejecución. No se llamó al proveedor.',
  AI_PRIVACY_GUARD: 'Falta la autorización de procesamiento externo o se bloqueó contenido no permitido.',
  AI_RAG_NO_AUTHORIZED_SOURCES: 'No hay documentos técnicos autorizados para sustentar esta consulta.',
  NO_CREDENTIALS: 'El proveedor de inteligencia artificial no está configurado.',
  AI_DAILY_BUDGET_REACHED: 'Se alcanzó el límite diario; la tarea permanece programada.',
};

export const agentReasonLabel = (code: string) => reasons[code] ?? 'El análisis generativo no se completó; revisá el resultado y su disponibilidad.';
