# Auditoría inicial de gobernanza de datos

Fecha: 4 de diciembre de 2026
Alcance: inspección del código local de ENGRAIN. No se consultó Supabase de producción ni se modificaron datos reales.

## Hallazgos

| Área | Estado antes de este cambio | Evidencia local |
| --- | --- | --- |
| Trust Center | Implementado para modelos, riesgos, inventario, políticas de IA, auditoría y revisión humana. Es persistente en Prisma. | `backend/src/modules/governance/`, `GovernancePolicy`, `AIModelRegistry`, `RiskRegistry`, `DataInventory` |
| Políticas legales versionadas | No implementadas. `GovernancePolicy` contiene lineamientos internos de IA; no representa términos ni política de privacidad del usuario. | `governance-bootstrap.service.ts`, `governance.service.ts` |
| Consentimiento de usuario | No hay modelo ni ruta para registrar, consultar o revocar consentimiento. | Registro crea usuario/sesión y auditoría, pero no una aceptación versionada. |
| Registro | No solicita ni persiste aceptación de términos o aviso de privacidad. | `backend/src/modules/auth/auth.service.ts`, `frontend/src/pages/RegisterPage.tsx` |
| Solicitudes de acceso, rectificación y eliminación | No había modelos ni rutas de privacidad dedicadas. | No se encontraron módulos de solicitudes de privacidad. |
| Identidad y sesiones | Sesiones persistentes, hash de refresh token, revocación y autenticación JWT disponibles. No existe reautenticación específica para solicitar supresión. | `AuthSession`, `auth.service.ts`, `authenticate.ts` |
| Auditoría | `AuditLog` persistente; registra actor/recurso/acción y metadatos. Se puede extender con eventos mínimos de privacidad. | `AuditLog`, `writeAudit()` |
| Vehículos e historial | Entidades y dependencias extensas para propietarios, talleres, órdenes, mantenimientos, evidencias, transferencias, pasaportes y estudios. Una cascada global sería peligrosa. | Modelos `Vehicle`, `VehicleOwnership`, `WorkOrder`, `MaintenanceRecord`, `ServiceEvidence`, `VehiclePassport`, entre otros. |
| Almacenamiento y exportación | Hay integración de archivos privados para evidencias/fotos; no hay paquete de exportación de privacidad ni retención temporal asociada. | `backend/src/modules/external-data/supabase-storage.ts` |
| Notificaciones | Notificaciones internas persistentes disponibles. No se verificó un servicio general de correo para avisos de privacidad. | Modelo `Notification`; servicio de correo encontrado para restablecimiento de contraseña. |
| n8n | No se encontró un workflow ejecutable WF-03 en el backend. La operación de n8n corresponde al usuario; no se ejecutó ninguna integración. | Revisión de módulos y rutas locales. |

## Cambios aditivos de esta entrega

- Se agregan modelos persistentes para documentos versionados, consentimientos, solicitudes y acciones auditables.
- Se prepara una migración PostgreSQL aditiva. No borra ni altera tablas existentes.
- `subjectUserId` se puede desvincular para permitir conservar evidencia mínima de una solicitud sin conservar una FK personal; las acciones y consentimientos restringen borrados accidentales.
- El registro valida las versiones activas de términos y privacidad y persiste sus IDs exactos cuando ambas existen. No se agregan aceptaciones retroactivas.
- El centro de privacidad lista versiones publicadas, historial de preferencias opcionales y solicitudes propias; las solicitudes requieren reautenticación con contraseña.
- La solicitud de acceso aprobada entrega un JSON autenticado `no-store` y requiere acuse para pasar a completada. El export excluye credenciales y datos de terceros.
- El panel exclusivo `SUPER_ADMIN` publica documentos con hash, revisa solicitudes, genera notificaciones internas y ofrece un conteo `DRY_RUN` de dependencias para eliminaciones.
- La migración no se aplicó a Supabase ni a ningún entorno remoto.

## Riesgos y decisiones pendientes

1. Se necesitan textos de términos, privacidad y avisos aprobados por la persona responsable antes de publicarlos o exigir su aceptación en registro. No se inventa aprobación jurídica.
2. Los plazos, bases de tratamiento, retención contable/técnica, transferencias internacionales y excepciones a la supresión requieren validación jurídica para Costa Rica.
3. No se hizo inventario de filas reales ni de configuración RLS de Supabase; hacerlo requiere acceso de solo lectura al entorno objetivo.
4. No deben ejecutarse supresiones en producción hasta aprobar reglas de conservación, verificar identidad, probar dependencias con datos sintéticos y revisar restauración.
5. Las órdenes, evidencias de terceros, facturas, auditorías y registros firmados no se eliminan en cascada como parte de la solicitud del propietario.

## Próximas etapas y límites actuales

- No se cargaron documentos legales: falta que la persona responsable entregue texto revisado. Hasta publicar términos y política, el registro no genera aceptaciones ficticias y sigue disponible; cuando ambas versiones se publiquen, el backend exige su aceptación.
- El registro de rectificación todavía no ejecuta cambios en campos ni conserva adjuntos. La solicitud puede revisarse y aprobarse, pero no marcarse completada.
- Las solicitudes de supresión no ejecutan borrado, anonimización ni revocación de sesiones/pasaportes. Sólo generan dependencias de lectura y quedan a revisión; no existe regla aprobada de retención.
- La exportación JSON cubre perfil, preferencias, titularidades vigentes, registros de mantenimiento creados por la cuenta, órdenes creadas y metadatos de evidencias cargadas por la cuenta. No es una exportación de todas las conversaciones/terceros ni un archivo temporal en almacenamiento privado.
- Las notificaciones de decisión son internas a ENGRAIN. No se verificó correo transaccional general ni una integración WF-03 de n8n.
- Las pruebas y compilaciones locales no prueban esquema RLS, migración contra un Supabase aislado, descarga desde Android ni ejecución end-to-end en Railway.

Esta entrega implementa una base persistente y auditable de Etapas 1–2 y un análisis dry-run de Etapa 3. No declara cumplimiento legal integral ni habilita acciones destructivas en producción.
