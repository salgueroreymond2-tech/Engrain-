// Definiciones funcionales pendientes de infraestructura y verificación en n8n.
export const workflowCatalog = [
  { id: 'WF-01', name: 'Ingesta documental vehicular', agentId: 'AG-01', trigger: 'Documento autorizado recibido', dependency: 'Ingesta segura y evento confiable' },
  { id: 'WF-02', name: 'Consulta de conocimiento vehicular', agentId: 'AG-02', trigger: 'Consulta autorizada del vehículo', dependency: 'Ejecución explícita y trazabilidad del agente' },
  { id: 'WF-03', name: 'Revisión de diagnóstico', agentId: 'AG-03', trigger: 'Diagnóstico registrado y autorizado', dependency: 'Evento confiable y revisión humana' },
  { id: 'WF-04', name: 'Recordatorio de mantenimiento', agentId: 'AG-04', trigger: 'Programación próxima a vencer', dependency: 'Planificador, consentimiento y canal de comunicación' },
  { id: 'WF-05', name: 'Revisión de inconsistencias del historial', agentId: 'AG-05', trigger: 'Nuevo registro autorizado', dependency: 'Evento confiable y análisis determinista' },
  { id: 'WF-06', name: 'Seguimiento operativo del taller', agentId: 'AG-07', trigger: 'Consulta programada de órdenes autorizadas', dependency: 'Planificador, membresía y contexto de taller' },
  { id: 'WF-07', name: 'Correo clasificado', agentId: 'AG-24', trigger: 'Correo autorizado recibido', dependency: 'Buzón OAuth y revisión humana' },
  { id: 'WF-08', name: 'Archivo documental', agentId: 'AG-25', trigger: 'Documento empresarial recibido', dependency: 'Almacenamiento privado, versiones y permisos' },
  { id: 'WF-09', name: 'Tareas administrativas', agentId: 'AG-26', trigger: 'Solicitud interna validada', dependency: 'Gestión de tareas y confirmación' },
  { id: 'WF-10', name: 'Circuito de aprobaciones', agentId: 'AG-27', trigger: 'Solicitud registrada', dependency: 'Políticas y decisión humana autenticada' },
  { id: 'WF-11', name: 'Actualización de conocimiento RAG', agentId: 'AG-28', trigger: 'Documento aprobado y publicado', dependency: 'Versiones, autorización e índice aislado por organización' }
].map((workflow) => ({ ...workflow, status: 'IN_DEVELOPMENT' as const, executable: false }));
