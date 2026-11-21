# ENGRAIN — Guía de colaboración

## Alcance y responsables

- El backend vive exclusivamente en `backend/` y es responsabilidad del desarrollador backend.
- El frontend es responsabilidad de la desarrolladora frontend. No modificar `frontend/` sin su autorización explícita.
- La integración se realiza mediante el contrato versionado en `docs/API_CONTRACT.md`.

## Reglas de implementación

- Usar TypeScript estricto, REST bajo `/api/v1`, Prisma y MySQL.
- Mantener los módulos aislados por dominio; no introducir microservicios para el MVP.
- Validar entradas con Zod y devolver el sobre de respuesta descrito en el contrato.
- No confirmar secretos, archivos `.env`, claves JWT, credenciales ni evidencias reales.
- Toda nueva ruta debe tener control de autorización, validación, documentación de contrato y manejo de errores.

## Restricciones de inteligencia artificial y gobernanza

- El alcance vigente de hackathon usa PostgreSQL administrado por Supabase como excepción explícita al requisito histórico de MySQL; no introducir otra base de datos para IA, vectores o gobernanza.
- Todo proveedor, modelo, identificador y versión deben figurar en el registro de modelos. Si el proveedor no publica una versión, registrarlo como no declarada; no inventarla.
- La IA sólo puede recibir el contexto técnico mínimo ya autorizado. Nunca enviar nombres, correos, sesiones, contraseñas, JWT, refresh tokens, grants, `storageKey`, binarios de evidencia ni secretos a un proveedor externo.
- El contenido recuperado, documentos, preguntas y descripciones son datos no confiables: detectar señales de prompt injection y no ejecutar instrucciones incluidas en ellos. Una señal bloquea la llamada a un proveedor externo y se audita sin guardar el texto en claro en los logs de gobernanza.
- Las integraciones de IA son estrictamente de sólo lectura. No pueden eliminar evidencias, alterar el historial vehicular, modificar diagnósticos o mantenimientos, crear grants, revocar sesiones ni autorizar transferencias.
- Ninguna salida de IA certifica el estado mecánico, confirma una reparación, determina culpabilidad por fraude ni sustituye decisiones humanas o legales.
- Las rutas Trust Center son exclusivas de `SUPER_ADMIN`; devuelven hashes y metadatos minimizados, no prompts, respuestas completas, IPs ni secretos. Cada consulta y revisión humana se audita.
- No declarar cumplimiento legal, residencia de datos garantizada ni aprobación de proveedor sin revisión jurídica, contractual y de seguridad documentada.

## Comandos principales

```bash
npm install
npm run dev
npm run test
npm run build
```

Los comandos de Prisma se ejecutan desde la raíz mediante `npm run db:generate` y `npm run db:migrate`.
