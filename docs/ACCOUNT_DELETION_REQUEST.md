# Solicitud de eliminación de cuenta

El usuario encuentra «Mi cuenta» en el menú de escritorio y en las opciones del avatar. En móvil puede entrar por «Perfil y notificaciones». Desde el perfil, «Solicitar eliminación de mi cuenta» abre directamente el formulario con alcance ACCOUNT:

- Propietario: `/owner/account/privacy?request=deletion`.
- Taller o mecánico: `/workshop/account/privacy?request=deletion`.

El usuario revisa la descripción, escribe `SOLICITAR ELIMINACIÓN`, confirma su contraseña actual y registra la solicitud. El formulario muestra el código y el estado confirmado por el servidor. «Mis solicitudes» vuelve a consultar los registros al recargar y permite revisar su resolución. Un error de autenticación o red no se presenta como éxito; la contraseña se limpia al terminar cada intento.

Se reutilizan `POST /api/v1/privacy/me/requests` y `GET /api/v1/privacy/me/requests`, con JWT y usuario obtenido de la sesión. El backend verifica bcrypt, guarda la petición en PostgreSQL/Supabase, registra la verificación de identidad y auditoría, y conserva el evento del outbox existente. Una solicitud activa de eliminación de ACCOUNT se devuelve al mismo usuario, después de reautenticarse, sin crear otra solicitud ni otro evento. La comprobación se serializa con un bloqueo transaccional de PostgreSQL por usuario; no requiere migraciones nuevas.

El administrador encuentra los casos en **Administración → Privacidad**, con los controles de revisión existentes, exclusivos de SUPER_ADMIN. Solicitar o aprobar el tratamiento no ejecuta un borrado. El cierre o anonimización efectiva requiere el procedimiento administrativo de conservación y dependencias; esta entrega no incorpora un ejecutor destructivo ni afirma haber eliminado cuentas.

El registro y seguimiento funcionan mediante Express y Supabase. No requieren que n8n esté activo ni dependen de enviar correo. La presencia de un evento de automatización no demuestra que se haya entregado una notificación externa.

Validación de esta entrega: **14 pruebas backend y 11 frontend aprobadas**, incluidos contraseña incorrecta, duplicados, alcance ACCOUNT, confirmación y seguimiento; TypeScript y build. **Dos recorridos Chromium aprobados**, para propietario en escritorio y taller en móvil: formulario desde el perfil, envío, consulta tras recarga y visualización en el panel administrativo. Los recorridos de navegador usan estado HTTP sintético; no representan solicitudes ni borrados realizados contra cuentas de producción.
