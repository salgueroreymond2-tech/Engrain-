# Evidencia FWD — gobernanza de datos personales

## Actualización de auditoría — 7 de diciembre de 2026

El sitio ahora ofrece rutas públicas para la política y los términos publicados desde la base; si una versión no está publicada, muestra ese estado y no inventa texto. El centro de cuenta enlaza a esas páginas. El backend sigue exigiendo y guardando, en la misma transacción del registro, aceptación explícita de los identificadores vigentes. Se añadieron pruebas de persistencia para esa aceptación. La cola administrativa requiere rol `SUPER_ADMIN`; aprobar o calcular impacto de eliminación exige identidad reautenticada.

La eliminación efectiva permanece **bloqueada y no implementada**: no se encontró un catálogo de retención aprobado por categoría ni reglas para respaldos, datos contables, evidencia u órdenes que también afectan a terceros. Las solicitudes pueden registrarse, auditarse, revisarse y analizarse en modo de sólo lectura; no se ejecuta una supresión ni se permite completar una solicitud de eliminación como si ya se hubiera realizado. La rectificación también requiere acción humana documentada; una aprobación administrativa no modifica datos por sí sola.

La revisión de fuentes oficiales detectó que el texto de febrero de 2024 citado anteriormente es un proyecto legislativo, no evidencia de una reforma promulgada. Se corrigió `docs/governance/PRIVACY_POLICY.md` para no afirmar que el plazo de 72 horas se convirtió en ley. Debe revisarse nuevamente el texto consolidado con asesoría jurídica antes de publicar la política o configurar plazos. No se creó ni publicó contenido legal ficticio.

Estado: incremento inicial implementado; validación jurídica, migración aislada y ejecución de supresión permanecen pendientes.

## Trazabilidad

| Requisito del prompt | Implementación | Evidencia/verificación | Estado |
| --- | --- | --- | --- |
| Versionar y consultar documentos | `PrivacyDocument`, SHA-256, borrador/publicación/retirada. Sólo `SUPER_ADMIN` publica. | `backend/src/modules/governance/privacy.service.ts`; pruebas de hash y retirada de versión | Implementado en backend y panel |
| Aceptación al registrarse | Cuando están publicadas ambas versiones efectivas, backend exige sus IDs y escribe dos registros `REGISTRATION_CHECKBOX` en la transacción de cuenta. | `auth.service.ts`; `RegisterPage.tsx` | Implementado; requiere documentos revisados publicados |
| Preferencias opcionales | Eventos persistentes e independientes de términos, con versión del aviso. | `POST /privacy/me/consents`; centro de privacidad | Implementado |
| Acceso a datos | Solicitud con reautenticación, revisión admin, export JSON authenticated/no-store y acuse. | API contract; pruebas de solicitud, permiso y componente | Parcial: categorías documentadas, no exhaustivo |
| Rectificación | Solicitud y decisión motivada guardadas. | `PrivacyRequest`, revisión admin | Parcial: no aplica una corrección de datos automáticamente ni adjunta evidencia |
| Eliminación de cuenta | Solicitud con contraseña y confirmación; conteo dry-run de relaciones. | `GET /privacy/admin/requests/:id/deletion-impact`; prueba `changesApplied:false` | Parcial: no hay borrado/anonimización ni reglas de retención aprobadas |
| Protección de auditoría | Acciones append-only por API; `AuditLog` registra evento minimizado. | `PrivacyRequestAction`, `writeAudit()` | Implementado para operaciones disponibles |
| Notificar decisiones | Al aprobar/rechazar se crea notificación interna persistente. | `Notification` tipo `SYSTEM` | Implementado; correo transaccional no verificado |
| Integración n8n WF-03 | No se llamó ni se configuró n8n. | Auditoría de rutas y servicios locales | Pendiente; el usuario administra n8n |

## Diagrama de aceptación y preferencias

```mermaid
flowchart TD
  A[Responsable crea borrador] --> B[Revisión humana del texto]
  B --> C{Publicación confirmada por SUPER_ADMIN}
  C -->|Sí| D[Versión publicada con SHA-256]
  D --> E[Registro carga las versiones efectivas]
  E --> F[Persona acepta términos y privacidad por separado]
  F --> G[Servidor valida IDs y persiste consentimientos en la transacción]
  D --> H[Centro muestra aviso opcional]
  H --> I[Persona concede o revoca finalidad opcional]
  I --> J[Evento nuevo persistido; historial preservado]
```

No hay aceptación retroactiva. Antes de publicar documentos revisados, no se presenta una aceptación como registrada.

## Diagrama de solicitud de eliminación

```mermaid
flowchart TD
  A[Usuario autenticado] --> B[Reconfirma contraseña y frase]
  B --> C[Solicitud persistida UNDER_REVIEW]
  C --> D[SUPER_ADMIN revisa alcance]
  D --> E[DRY_RUN cuenta relaciones sin modificar datos]
  E --> F{Reglas y dependencias aprobadas}
  F -->|No| G[Pendiente; datos intactos]
  F -->|Sí, en una etapa futura| H[Tratamiento controlado con acciones verificadas]
  H --> I[Resultado auditable y notificación]
```

El camino futuro del diagrama no está implementado. El estado `APPROVED` no autoriza una eliminación, y ninguna ruta actual cambia una solicitud de eliminación a `COMPLETED`.

## Roles y permisos

| Actor | Permisos |
| --- | --- |
| Usuario autenticado | Ver documentos públicos, consultar sólo sus propias preferencias/solicitudes, enviar solicitudes con reautenticación, descargar un export propio aprobado, acusar su entrega |
| `SUPER_ADMIN` | Crear/publicar documentos, ver cola y datos mínimos de caso, aprobar/rechazar con motivo, leer conteo dry-run |
| Taller/organización | No puede ver solicitudes globales de privacidad ni operar datos de propietarios mediante este módulo |
| Proveedor/n8n | Sin permisos ni ruta de ejecución en este incremento |

## Decisiones pendientes

- Aprobación jurídica de contenido y versiones de política/términos.
- Bases de tratamiento, plazos legales por tipo de solicitud, conservación fiscal/técnica, transferencias y tratamiento de respaldos.
- Política y prueba de anonimización con riesgo de reidentificación.
- Catálogo formal `DataRetentionRule`, motor de planificación/ejecución idempotente y recuperación.
- Migración `20261204120000_real_privacy_governance` en entorno aislado con respaldo verificable; nunca ejecutar una prueba destructiva en producción.
- Canal de correo notificado y revisión de copias derivadas en proveedores externos.

## Resultados de verificación local

- `backend`: build TypeScript exitoso; 62 archivos de prueba aprobados, 3 omitidos; 278 pruebas aprobadas y 17 omitidas.
- `frontend`: build React/Vite exitoso; 29 archivos y 60 pruebas aprobados.
- Prisma 7: generación del cliente y validación de esquema exitosas.
- Playwright: 24 pruebas de navegador aprobadas con respuestas API aisladas/mocks; no equivalen a integración contra Railway o Supabase.
- No se aplicó migración remota ni se usaron datos reales.
- El build del frontend conserva una advertencia existente sobre el tamaño de un bundle (>500 KB) y advertencias informativas de comentarios de Zod/Rollup.
