# Catálogo de agentes — estado de implementación

El catálogo previo conserva sus seis identificadores y el endpoint `GET /api/v1/ai/agents` devuelve por separado los AG-01 a AG-28 en `plannedAgents`. El usuario confirmó que AG-01 a AG-12 deben generarse: sus responsabilidades abajo son nuevas definiciones, no una correspondencia histórica reconstruida. `executable: false` indica que la ejecución desde el catálogo común aún no está disponible, aunque algunas capacidades existentes puedan reutilizarse.

| Identificador | Capacidad | Estado |
| --- | --- | --- |
| AG-01 | Extracción documental general | En desarrollo. La ingesta RAG recibe texto ya extraído; no existe extracción general de archivos. |
| AG-02 | Conocimiento vehicular | Parcial: consulta RAG local autorizada, bloquea señales de prompt injection y devuelve citas. No llama a un LLM externo. |
| AG-03 | Asistente de diagnóstico | Parcial: consulta lecturas y fichas del catálogo existente; descarta escaneos simulados y audita. No ejecuta un escaneo físico ni genera un diagnóstico profesional. |
| AG-04 | Recordatorios de mantenimiento | Parcial: consulta programaciones y permite crear una tras revisión humana. No se envían notificaciones automáticas. |
| AG-05 | Consistencia del historial | Conectado al análisis determinista existente mediante `/ai/agents/AG-05/execute`, con autorización, límites y auditoría. Disponible en el AI Hub de taller; requiere verificación integral con datos reales autorizados. |
| AG-06 | Revisión de evidencias de servicio | Parcial: agrega metadatos autorizados de evidencia; no abre binarios ni valida autenticidad. |
| AG-07 | Operaciones del taller | Parcial: consulta y resume órdenes de la organización autorizada, sin modificar estados. |
| AG-08 | Investigación de fuentes vehiculares | Parcial: el AI Hub integra los estudios existentes y enlaces de consulta manual. No realiza consultas institucionales automáticas. |
| AG-09 | Asesor de compra vehicular | Parcial: prepara una lista de verificación con registros autorizados; no recomienda comprar ni certifica condición legal/mecánica. |
| AG-10 | Priorización de reportes | Parcial: AI Hub usa la ruta de triage existente con síntomas seleccionados, autorización y revisión humana. Jev real está bloqueado por privacidad hasta validar la minimización; demo y no disponible se muestran explícitamente. |
| AG-11 | Seguimiento de cuentas por cobrar | En desarrollo. No existe un módulo contable de facturas y pagos. |
| AG-12 | Asistente de pasaporte digital | Parcial: reúne registros autorizados en una vista interna; no emite ni comparte el pasaporte. |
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

## Actualización de ejecución numerada — 3 de diciembre de 2026

La rama `ray` habilita consultas de sólo lectura y auditadas para AG-02, AG-06, AG-07, AG-09, AG-10 y AG-12, además de AG-03, AG-04, AG-05 y AG-08 que ya tenían ruta. El endpoint es `POST /api/v1/ai/agents/:id/execute`; la interfaz para propietarios y talleres muestra los agentes que aplican a su rol y sus fuentes/limitaciones. Cada ejecución revalida acceso al vehículo o la membresía de la organización de taller, devuelve procedencia y registra `AgentExecution` en auditoría.

- **AG-02 — Conocimiento vehicular:** recupera fuentes RAG permitidas; pregunta limitada a 800 caracteres; bloquea prompt injection. La recuperación se ejecuta localmente.
- **AG-06 — Revisión de evidencias:** agrega tipo y MIME de evidencias; no abre archivos binarios, no confirma emisor ni autenticidad.
- **AG-07 — Operaciones del taller:** cuenta órdenes, abiertas y abiertas por más de siete días en toda la organización autorizada; muestra hasta las 100 más antiguas y no cambia órdenes.
- **AG-09 — Revisión previa a compra:** organiza datos de historial, mantenimiento, diagnósticos, evidencias y estudio disponible; presenta secciones institucionales pendientes de comprobación. No recomienda comprar ni certifica situación legal o mecánica.
- **AG-10 — Priorización de reportes:** resume señales de triage ya guardadas y pendientes de revisión humana; no decide seguridad ni modifica evaluaciones.
- **AG-12 — Pasaporte digital:** reúne ficha, eventos, mantenimientos, diagnósticos y cobertura autorizados; no emite ni comparte el pasaporte.

Los diez son endpoints funcionales de recuperación/reglas con auditoría, pero **no equivalen a diez agentes generativos conectados a un LLM**. DeepSeek permanece bloqueado por la puerta de privacidad y aprobación del modelo; el resultado del proveedor, clave activa y aprobación Trust Center deben verificarse antes de afirmar uso generativo operativo. Las ejecuciones simuladas conservan su etiqueta.

AG-01 sigue bloqueado para extracción general porque la plataforma sólo recibe texto extraído por un actor autorizado; no procesa binarios con OCR/parseo propio. AG-11 sigue bloqueado porque ENGRAIN no tiene un modelo contable de facturas/cuentas por cobrar ni datos para conciliar pagos. No se crean resultados ficticios para cubrir esas dependencias.

Verificación de esta tanda: build de backend y frontend, pruebas específicas de autorización/contexto, bloqueo de inyección, metadatos sin acceso al binario, revisión humana de triage y consolidación de fuentes. Las suites completas y pruebas con cuentas/datos autorizados aún deben correr antes de integrar a producción.
