# Catálogo de agentes — estado de implementación

El catálogo previo conserva sus seis identificadores y el endpoint `GET /api/v1/ai/agents` devuelve por separado los AG-01 a AG-28 en `plannedAgents`. El usuario confirmó que AG-01 a AG-12 deben generarse: sus responsabilidades abajo son nuevas definiciones, no una correspondencia histórica reconstruida. `executable: false` indica que la ejecución desde el catálogo común aún no está disponible, aunque algunas capacidades existentes puedan reutilizarse.

| Identificador | Capacidad | Estado |
| --- | --- | --- |
| AG-01 | Extracción documental general | En desarrollo. La ingesta RAG recibe texto ya extraído; no existe extracción general de archivos. |
| AG-02 | Conocimiento vehicular | En desarrollo. Existe RAG de vehículo; falta integración del agente numerado y validación integral. |
| AG-03 | Asistente de diagnóstico | Parcial: consulta lecturas y fichas del catálogo existente; descarta escaneos simulados y audita. No ejecuta un escaneo físico ni genera un diagnóstico profesional. |
| AG-04 | Recordatorios de mantenimiento | Parcial: consulta programaciones y permite crear una tras revisión humana. No se envían notificaciones automáticas. |
| AG-05 | Consistencia del historial | Conectado al análisis determinista existente mediante `/ai/agents/AG-05/execute`, con autorización, límites y auditoría. Disponible en el AI Hub de taller; requiere verificación integral con datos reales autorizados. |
| AG-06 | Revisión de evidencias de servicio | En desarrollo. Existen evidencias y revisión humana; falta flujo del agente. |
| AG-07 | Operaciones del taller | En desarrollo. Existe especialista de taller previo; falta integración del agente numerado. |
| AG-08 | Investigación de fuentes vehiculares | Parcial: el AI Hub integra los estudios existentes y enlaces de consulta manual. No realiza consultas institucionales automáticas. |
| AG-09 | Asesor de compra vehicular | En desarrollo. Existe especialista previo de compra; falta integración del agente numerado. |
| AG-10 | Priorización de reportes | Parcial: AI Hub usa la ruta de triage existente con síntomas seleccionados, autorización y revisión humana. Jev real está bloqueado por privacidad hasta validar la minimización; demo y no disponible se muestran explícitamente. |
| AG-11 | Seguimiento de cuentas por cobrar | En desarrollo. No existe un módulo contable de facturas y pagos. |
| AG-12 | Asistente de pasaporte digital | En desarrollo. Existe pasaporte con permisos; falta flujo del agente. |
| AG-13 | Recepción | Parcial: vista previa y clasificación deterministas del servicio declarado, y creación humana de borrador; faltan adjuntos, gestión completa de recepción y pruebas de integración reales. |
| AG-14 | Citas | En desarrollo; sin flujo implementado. |
| AG-15 | Control de calidad | En desarrollo; sin flujo implementado. |
| AG-16 | Compras | En desarrollo; sin flujo implementado. |
| AG-17 | Facturas | En desarrollo; sin flujo implementado. |
| AG-18 | Conciliación | En desarrollo; sin flujo implementado. |
| AG-19 | Reportes | En desarrollo; sin flujo implementado. |
| AG-20 | Validación documental | En desarrollo; sin flujo implementado. |
| AG-21 | Atención al cliente | En desarrollo; sin flujo implementado. |
| AG-22 | Posservicio | En desarrollo; sin flujo implementado. |
| AG-23 | Documentos y vencimientos | En desarrollo; sin flujo implementado. |
| AG-24 | Correo | En desarrollo; sin conexión implementada. |
| AG-25 | Gestión documental | En desarrollo; sin flujo de Office implementado. |
| AG-26 | Asistencia administrativa | En desarrollo; sin flujo implementado. |
| AG-27 | Aprobaciones | En desarrollo; sin flujo implementado. |
| AG-28 | Conocimiento empresarial | En desarrollo; el RAG vehicular existente no equivale a este flujo. |

La vista previa AG-13 valida rol, vehículo y contexto de taller, registra metadatos de auditoría y construye un resumen con reglas deterministas. No envía datos a un proveedor, no hace un diagnóstico y no crea una orden. La confirmación humana llama a la ruta existente de creación de órdenes con `DRAFT`, repite la autorización y usa la clave de la vista previa para evitar duplicados al reintentar. La interfaz no ofrece este flujo en modo demo; crear una nueva vista previa genera una nueva clave.
