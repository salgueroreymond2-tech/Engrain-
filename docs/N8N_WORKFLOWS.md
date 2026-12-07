# Workflows de ENGRAIN

El usuario confirmó que WF-01–WF-06 deben generarse. Los nombres y disparadores siguientes son nuevas definiciones para este proyecto, no una recuperación de workflows anteriores. El catálogo `GET /api/v1/ai/workflows` los expone a `SUPER_ADMIN` y `WORKSHOP_ADMIN` como `IN_DEVELOPMENT`, `executable: false`. No hay exportaciones JSON ni ejecución comprobada: las definiciones aún no son workflows n8n funcionales.

| ID | Proceso | Agente | Disparador previsto | Dependencia principal |
| --- | --- | --- | --- | --- |
| WF-01 | Ingesta documental vehicular | AG-01 | Documento autorizado recibido | Ingesta segura y evento confiable |
| WF-02 | Consulta de conocimiento vehicular | AG-02 | Consulta autorizada del vehículo | Ejecución explícita y trazabilidad |
| WF-03 | Revisión de diagnóstico | AG-03 | Diagnóstico registrado y autorizado | Evento confiable y revisión humana |
| WF-04 | Recordatorio de mantenimiento | AG-04 | Programación próxima a vencer | Planificador, consentimiento y canal |
| WF-05 | Revisión de inconsistencias del historial | AG-05 | Nuevo registro autorizado | Evento confiable y análisis determinista |
| WF-06 | Seguimiento operativo del taller | AG-07 | Consulta programada de órdenes autorizadas | Planificador, membresía y contexto de taller |
| WF-07 | Correo clasificado | AG-24 | Correo autorizado recibido | Buzón OAuth y revisión humana |
| WF-08 | Archivo documental | AG-25 | Documento empresarial recibido | Almacenamiento privado, versiones y permisos |
| WF-09 | Tareas administrativas | AG-26 | Solicitud interna validada | Gestión de tareas y confirmación |
| WF-10 | Circuito de aprobaciones | AG-27 | Solicitud registrada | Políticas y decisión humana autenticada |
| WF-11 | Actualización de conocimiento RAG | AG-28 | Documento aprobado y publicado | Versiones y autorización por organización |

Cada implementación requiere autenticación de extremo a extremo, autorización del contexto antes de acceder a recursos, evento verificable, persistencia y deduplicación por organización, reintentos limitados, auditoría minimizada y pruebas reales. Ningún workflow debe hacer envíos, aprobaciones o modificaciones sensibles en nombre de la IA. El comando `n8n` existe en la máquina; eso no demuestra que una instancia, sus credenciales o sus flujos estén configurados o funcionando.

## WF-01 a WF-03 implementados para importación

Los nuevos exports funcionales son distintos del catálogo histórico de la tabla anterior y están en `n8n/workflows/`. Incluyen disparadores programados, llamada autenticada al backend, reintentos y validación del resultado minimizado. Las rutas Express y el outbox transaccional están descritos en `docs/API_CONTRACT.md`.

Los tres JSON permanecen **inactivos y sin credenciales**. No se encontró una instancia n8n conectada ni acceso a sus credenciales, por lo que no hay evidencia de ejecuciones reales; esta entrega no se declara completa según el requisito de aceptación. Consulta `n8n/README.md` para aplicar la migración, configurar la clave fuera del repositorio, importar, probar primero en staging y activar.
