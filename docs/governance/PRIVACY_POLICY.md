# ENGRAIN — borrador operativo de privacidad

**Documento interno. No es la política pública vigente ni una opinión jurídica.** La versión mostrada a usuarios debe ser creada, revisada y publicada por la persona responsable desde el panel de gobernanza.

## Tratamiento previsto

ENGRAIN procesa datos de cuenta para autenticación; datos del vehículo y registros de servicio para gestionar el historial; y metadatos de ejecución para mantener auditoría. Las solicitudes opcionales de marketing y analítica se guardan separadas de la aceptación de términos y del aviso de privacidad. Los proveedores generativos habilitados reciben sólo el contexto técnico mínimo autorizado; no reciben nombres, correos, VIN, placas, sesiones, credenciales ni archivos de evidencia.

El acceso a vehículo, órdenes, evidencia y pasaportes se controla por permisos del backend. Los archivos se alojan en almacenamiento privado. Los periodos de retención, el tratamiento de respaldos, las transferencias internacionales y los datos de terceros necesitan reglas aprobadas antes de ofrecer la supresión como una operación completada.

## Referencias legales por confirmar

- La [Ley N.º 8968 publicada en La Gaceta](https://www.imprentanacional.go.cr/pub/2011/09/05/COMP_05_09_2011.html) es una fuente primaria para revisar el régimen costarricense de datos personales; la aplicabilidad y el texto consolidado vigente deben ser confirmados por asesoría jurídica.
- El documento publicado en La Gaceta el [7 de febrero de 2024](https://www.imprentanacional.go.cr/pub/2024/02/07/COMP_07_02_2024.html) se titula como proyecto de adición de los artículos 12 bis y 12 ter y consigna que el expediente aún no tenía comisión asignada. Este documento, por sí solo, no permite afirmar que la propuesta de notificación de incidentes en 72 horas se convirtiera en ley.
- La publicación del [16 de octubre de 2026](https://www.imprentanacional.go.cr/pub/2026/10/16/ALCA139_16_10_2026.pdf) incluye otra propuesta legislativa de reforma a la Ley 8968. Su publicación no equivale a promulgación.

Estas referencias no sustituyen la consulta de legislación consolidada, reglamentos, criterios de PRODHAB ni revisión legal del modelo de ENGRAIN. El proyecto no declara cumplimiento jurídico.

## Funciones disponibles y límites

- La política y los términos se almacenan versionados, con hash SHA-256 y estado de publicación. El sitio público sólo muestra versiones publicadas y vigentes.
- El registro requiere aceptación explícita de los dos documentos actuales y persiste cada aceptación con la versión vinculada. No se inventan consentimientos retroactivos.
- El centro autenticado permite consultar documentos, preferencias opcionales, solicitudes y su estado; el acceso a los datos propios requiere aprobación y genera una descarga sin caché.
- La solicitud de rectificación se registra y revisa, pero su aprobación no modifica datos por sí sola.
- La solicitud de eliminación se reautentica, se revisa y ofrece un análisis de impacto de sólo lectura. No hay ejecución de borrado/anonimización porque faltan reglas aprobadas de retención y evaluación de referencias de terceros. No se presenta como completada.

## Pendientes antes de producción

Asesoría jurídica debe aprobar el contenido público, base/finalidad de tratamiento, plazos de respuesta y conservación por categoría, manejo de respaldos, transferencias y proveedores. El responsable de seguridad y producto debe definir retención y pruebas de borrado por categoría. Después deben añadirse ejecución idempotente, evidencia verificable, invalidación de accesos, notificación de resultado y pruebas aisladas con datos sintéticos. No ejecutar borrados contra producción durante esta validación.
