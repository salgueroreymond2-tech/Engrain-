# Reporte de pruebas — ENGRAIN

Fecha: 21 de noviembre de 2026.

Actualización RAG: compilación TypeScript aprobada; 25 pruebas unitarias en 13 archivos aprobadas; y el escenario de integración RAG en Supabase aprobó recuperación textual, citas persistidas, aislamiento del vehículo y respuesta sin evidencia. La migración `20261122010000_engrain_rag` quedó aplicada.

Actualización Decision Engine: `npm test` aprobó 30 pruebas en 15 archivos (7 escenarios Supabase permanecen excluidos por defecto). La prueba unitaria cubre la clasificación eléctrica, la inconsistencia matemática neutral y la información insuficiente; otra prueba verifica el endpoint REST y el contrato `choice` de Clef mediante `fetch` simulado. El escenario contra Supabase aprobó creación `RULE_BASED` sin credenciales Clef, aislamiento frente a un usuario ajeno, `AuditLog` de solicitud/revisión y la transición humana terminal. La migración `20261122020000_engrain_decision_engine` está aplicada. No se declara una llamada real a Clef como probada: faltan credenciales de Cloudflare.

Actualización Trust Center: compilación TypeScript y 30 pruebas unitarias aprobadas. El escenario Supabase `enforces Trust Center least privilege...` aprobó con un worker Vitest (para respetar el límite del Session Pooler): un `SALES_AGENT` recibe `403`, una entrada con señal de prompt injection bloquea el proveedor externo y se registra sin copiar el prompt, `SUPER_ADMIN` puede añadir `AIHumanReview`, y dicha revisión no modifica la decisión vehicular de origen. La migración `20261122030000_engrain_trust_center` quedó aplicada. No se declara evaluación de precisión, cumplimiento legal ni activación real de DeepSeek/Clef.

## Alcance de la auditoría final

La ejecución final cubre autenticación y sesiones JWT, autorización y aislamiento de vehículos/talleres, Prisma/Supabase, hashes de integridad, Connect OBD2 simulado, catálogo y asistente IA, pasaporte público, QR, revocación, expiración y transferencia digital de demostración.

## Resultado

| Verificación | Resultado observado |
| --- | --- |
| Compilación TypeScript | Aprobada con `npm --prefix backend run build`. |
| Pruebas unitarias | 30 aprobadas; 15 archivos aprobados. Incluyen Decision Engine, extracción, fragmentación y citas RAG, además de health/CORS/errores, JWT/sesión, acceso, integridad, OBD2, IA y proveedores. |
| Integración Supabase | 8 escenarios aprobados individualmente: aislamiento de taller; OBD2/IA; pasaporte/QR/privacidad/revocación/expiración; transferencia; datos externos; RAG; Decision Engine; y Trust Center (mínimo privilegio, inyección, auditoría y supervisión humana). |
| Prisma/Supabase | 8 migraciones aplicadas y esquema actualizado, incluidas `20261122010000_engrain_rag`, `20261122020000_engrain_decision_engine` y `20261122030000_engrain_trust_center`. |
| Auditoría de producción | `npm audit --omit=dev --json`: 0 críticos, 4 altos transitivos ligados a Prisma 6; ver `KNOWN_LIMITATIONS.md`. |
| Docker | No probado: Docker Desktop no estaba activo en el equipo. El Dockerfile fue revisado y queda listo para construir en CI/hosting. |
| Frontend visual | No probado: el directorio/repositorio frontend no estaba disponible; se validaron contrato, CORS, Swagger y la URL QR configurable. |

No se declara una prueba visual del frontend ni una conexión OBD2 física como completadas.

## Comandos de cierre

```bash
npm --prefix backend run build
$env:RUN_INTEGRATION_TESTS='true'; npm --prefix backend test -- --run
npm --prefix backend exec -- prisma migrate status
```

## Controles manuales requeridos

- Abrir una URL pública de pasaporte en una sesión sin login y confirmar que no devuelve identidad de propietarios ni rutas de archivo.
- Revocar el enlace y confirmar `404`.
- Confirmar que QR apunta a `PUBLIC_PASSPORT_URL` HTTPS en el entorno desplegado.
- Revisar CORS desde el dominio real del frontend.
- Mantener la advertencia de transferencia digital visible en la interfaz.
