# OWASP Top 10:2025 — matriz de ENGRAIN

Referencia: [OWASP Top 10:2025](https://top10.owasp.org/2025/). Esta matriz describe evidencia de código y pruebas; no es una certificación ni implica que las diez categorías estén totalmente resueltas. Consulte `SECURITY_AUDIT.md` para riesgos y límites de pruebas externas.

| Categoría | Control y evidencia | Prueba disponible | Riesgo residual |
| --- | --- | --- | --- |
| A01 Control de acceso | `authenticate.ts`, `vehicle-access.policy.ts` y herramientas de agentes | `vehicle-access.policy.test.ts`, `workflow.authorization.test.ts` | Falta prueba integral de todos los caminos multiempresa y compartición por informe; no se auditó todo tráfico saliente. |
| A02 Configuración | Helmet en `app.ts`, CORS explícito en `cors-origins.ts`, errores genéricos | `app.test.ts`, `cors-origins.test.ts` | Cabeceras y proxy del despliegue no verificados; CSP debe revisarse con el frontend y Swagger reales. |
| A03 Cadena de suministro | Lockfiles y CI con `npm ci`, auditoría y Gitleaks; ver `TEST_REPORT.md` | Lockfiles comprobados con `npm ci --dry-run`; `npm audit` encontró vulnerabilidades | Hay alertas altas en dependencias backend y frontend; falta evaluar explotación y remedios, verificar artefactos y ejecutar CI en GitHub. |
| A04 Criptografía | bcrypt en `auth.service.ts`; AES-256-GCM con nonce y tag en `credential-vault.ts`; JWT con algoritmos explícitos | `auth.schemas.test.ts`, `credential-vault.test.ts`, `tokens.test.ts` | TLS, custodia y rotación de llaves no verificados en producción; contraseñas antiguas de más de 72 bytes requieren restablecimiento. |
| A05 Inyección | Esquemas Zod, Prisma parametrizado y React; se bloquea texto libre hacia proveedores externos | `auth.schemas.test.ts`, `text-extraction.service.test.ts`, `ai.provider.test.ts` | Cobertura de entradas, XSS y consultas del repositorio incompleta; filtros de prompt injection no son exhaustivos. |
| A06 Diseño inseguro | Autorización por vehículo, controles de procedencia y revisión humana | `diagnostic.security.test.ts`, `vehicle-triage-policy.service.test.ts` | Falta un modelo de amenazas validado con operación y revisión humana independiente. |
| A07 Autenticación | bcrypt, sesiones persistidas y revocables, límites por IP, rotación atómica | `auth.security.test.ts`, `tokens.test.ts` | No hay recuperación de contraseña ni MFA; almacenamiento en navegador accesible a JavaScript y limitador por proceso. |
| A08 Integridad | Hashes de eventos y credenciales autenticadas; firma JWT | `integrity.test.ts`, `credential-vault.test.ts`, `tokens.test.ts` | Hash no demuestra que una reparación ocurrió; falta comprobar la política de protección de ramas y origen de artefactos. |
| A09 Registros y alertas | Auditorías de acciones sensibles y errores sin objetos crudos | `auth.security.test.ts` verifica respuesta de error; servicios registran eventos | No se ha validado cobertura integral, retención, alertas ni monitoreo real. |
| A10 Condiciones excepcionales | Errores controlados, timeouts de proveedores, separación de demo y real | `vehicle-triage.provider-errors.test.ts`, `deepseek.provider.test.ts` | Faltan pruebas con caída real de proveedores, base de datos y múltiples procesos. |

## Modelo STRIDE resumido

- **Suplantación:** proteger claves y sesiones, comprobar rol vigente y caducidad. Pendientes MFA y recuperación verificable.
- **Manipulación:** Zod, autorización por recurso, hashes y AES-GCM. El hash no acredita realidad mecánica.
- **Repudio:** auditoría con actor y acción; falta verificar retención y monitoreo en el entorno desplegado.
- **Divulgación:** mínimo privilegio, almacenamiento privado y contexto técnico mínimo; revisar todos los caminos multiempresa y políticas de proveedor.
- **Denegación de servicio:** límites de carga y frecuencia; falta almacenamiento distribuido y pruebas de capacidad.
- **Elevación de privilegios:** roles asignados por servidor y verificación del recurso; completar pruebas cruzadas de organizaciones y compartición selectiva.
