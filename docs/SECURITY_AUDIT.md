# Auditoría de seguridad — ENGRAIN

Auditoría inicial del 25 de noviembre de 2026. La base actual es PostgreSQL administrado en Supabase, conforme a la decisión del proyecto; no se propone cambiarla. Los estados describen el código inspeccionado y las comprobaciones indicadas, no certifican el entorno publicado.

| Control | Estado inicial | Evidencia o limitación |
| --- | --- | --- |
| Contraseñas | Implementado con problemas | bcrypt con coste 12 y respuestas genéricas en login. Falta comprobar protección uniforme de tiempo y pruebas de credenciales inválidas. |
| JWT y sesiones | Implementado con problemas | Hay expiración, tipos separados y sesión revocable; el algoritmo no se fija explícitamente y el rol se toma del JWT, por lo que un cambio de rol puede tardar hasta su expiración. |
| Rotación de refresh | Implementado con problemas | La firma puede repetir un token emitido en el mismo segundo; la actualización no es atómica frente a renovaciones concurrentes. |
| Cierre de sesión | Implementado con problemas | Existe revocación en backend, pero el cierre desde React sólo elimina el token local. |
| Token en navegador | Implementado con problemas | El access token persiste en `localStorage`; el frontend no utiliza el refresh token. Cualquier migración debe conservar la compatibilidad y explicar sus límites. |
| Roles y recursos | Implementado con problemas | Existen roles, membresías y grants de vehículo; las pruebas unitarias no sustituyen una revisión completa de todos los caminos multiempresa. |
| Validación | Implementado con problemas | Zod protege numerosas rutas; algunos esquemas de autenticación eliminan campos inesperados sin rechazarlos. |
| Helmet y CORS | Implementado con problemas | Helmet está activo y CORS usa lista configurable; faltan pruebas de orígenes no autorizados y validación estricta de configuración de producción. |
| Límites de uso | Implementado con problemas | Existen límites por ruta en memoria para autenticación, agentes y otros dominios; requieren comprobación de cobertura y un almacén compartido antes de escalar horizontalmente. |
| Archivos privados | Implementado con problemas | Se observan límites, validación de firma, autorización y enlaces firmados; no se verificó el bucket ni antivirus o configuración de producción. |
| RAG y agentes | Implementado con problemas | Hay recuperación filtrada, herramientas de lectura y filtros de inyección. La ruta RAG directa puede enviar texto no minimizado al proveedor; filtrar un fragmento con inyección no garantiza bloquear la llamada externa. Debe verificarse el aislamiento de organizaciones. |
| Errores y logs | Implementado con problemas | La API devuelve errores genéricos, pero algunos errores se imprimen íntegros en consola. No se ha verificado la configuración de logs del despliegue. |
| PostgreSQL/Supabase | Pendiente | Credenciales, privilegios, TLS, respaldo y acceso de red reales no pueden certificarse sólo desde el código. |
| n8n | Pendiente | El usuario se encarga de n8n; no hay una integración real verificada dentro del repositorio. No se declara protegida ni funcional. |
| Recuperación de contraseña | Pendiente | No se identificó un flujo de recuperación operativo para auditar. |
| MFA | Pendiente | Requiere diseño e implementación antes de un lanzamiento comercial para cuentas sensibles. |

## Cambios aplicados y límites

- Los JWT se firman y verifican con HS256 explícito; los nuevos tokens incluyen identificador aleatorio y la rotación usa actualización atómica. El rol y estado de la cuenta se consultan en cada petición autenticada. El login realiza bcrypt también si la cuenta no existe.
- El frontend solicita revocar la sesión al cerrar y avisa si no puede confirmarlo. El access token se guarda en `sessionStorage`, no en almacenamiento persistente; sigue accesible a JavaScript y no sustituye cookies HttpOnly ni una protección contra XSS.
- Se añadieron validación de orígenes CORS, HTTPS para producción, limitación de carga de fotos y logs de errores sin el objeto completo. Los limitadores siguen siendo locales a cada proceso.
- RAG y chat de agentes de texto libre usan evidencia local, con señalización del proveedor. El adaptador histórico compatible usa su alternativa local. Jev real queda bloqueado hasta disponer de una minimización verificable; en `auto` sólo aplica demo cuando está permitido y en `real` devuelve `UNAVAILABLE`. Clef y la verificación de consistencia reciben datos estructurados reducidos. Esta protección restringe las funciones externas y debe revisarse antes de volver a habilitarlas.
- Los controles automatizados no comprueban los permisos o configuración reales de Supabase, ni se probó una clave o servicio externo. Las pruebas de integración con Supabase se omiten sin su entorno específico. La seguridad de n8n queda fuera de este trabajo por instrucción del usuario.
- Las contraseñas nuevas se limitan a 72 bytes UTF-8 para evitar el truncamiento de bcrypt. El inicio de sesión conserva compatibilidad con cuentas anteriores; las contraseñas existentes que superen ese límite requieren un proceso seguro de cambio o restablecimiento.
- Pendiente: definir migración segura del token a cookies HttpOnly con protección CSRF; mejorar los límites distribuidos; auditar el aislamiento multiempresa completo y la revocación de conexiones Socket.IO ya abiertas; establecer recuperación de contraseña y MFA. La casilla visual de recordar sesión y la elección de tipo de cuenta requieren revisión de producto.

No se incluyen secretos ni se ejecutan migraciones remotas como parte de esta auditoría.
