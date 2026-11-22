# Estado de integraciones externas

Verificado el 21 de noviembre de 2026 contra los portales oficiales. Un formulario web de consulta no habilita a ENGRAIN a automatizarlo ni a tratar su resultado como una respuesta de API.

| Código | Estado | Consulta automática de placa | Implementación actual | Condición para habilitar producción |
| --- | --- | ---: | --- | --- |
| `HACIENDA` | `MANUAL_ONLY` | No | Instrucciones y evidencia documental | API oficial o autorización escrita con contrato. |
| `INS` | `MANUAL_ONLY` | No | Instrucciones y evidencia documental | API oficial o autorización escrita con contrato. |
| `DEKRA` | `MANUAL_ONLY` | No | Instrucciones y evidencia documental | API oficial o autorización escrita con contrato. |
| `COSEVI` | `REQUIRES_CREDENTIALS` | No | El formulario público queda en flujo humano; aunque el portal de datos abiertos requiere `auth_key`, ENGRAIN anuncia `allowsAutomation=false` hasta tener credenciales válidas y autorización de alcance. | Credenciales válidas y autorización explícita para el alcance requerido. |
| `REGISTRO_NACIONAL` | `REQUIRES_AGREEMENT` | No | Catálogo/configuración solamente. | Convenio, evaluación legal y credenciales autorizadas. |
| `MANUAL_DOCUMENT` | `REQUIRES_CREDENTIALS` en esta copia; `AVAILABLE` al configurar Storage | No aplica | Carga de PDF/imágenes, hash SHA-256 calculado por servidor, metadatos y enlace privado firmado. | Crear bucket privado `vehicle-external-evidence` y configurar `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` sólo en el backend. |
| `MOCK` | `AVAILABLE` | Sí, sólo demo | Perfil, impuestos, seguro, inspección, tránsito, registro/legal ficticios. | Nunca: está reservado para demo y requiere `SUPER_ADMIN`. |

Ningún proveedor gubernamental o privado anterior está marcado como integrado automáticamente. `MOCK` sólo representa datos sintéticos. `MANUAL_DOCUMENT` refleja la disponibilidad de Storage configurada en el backend; no equivale a integrar un proveedor oficial.
