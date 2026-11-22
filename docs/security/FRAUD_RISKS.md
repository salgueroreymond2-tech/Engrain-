# Indicadores de integridad y riesgo de fraude

Las señales de este documento son hipótesis para revisión humana. Engrain no determina intención, culpabilidad ni fraude. La falta de un registro también puede corresponder a trabajo no reportado, errores de fecha, sustitución del odómetro, carga repetida o límites de cobertura.

## Señales implementadas o registradas

| Señal | Regla / evidencia | Respuesta del sistema | Revisión recomendada | Riesgo de falso positivo |
| --- | --- | --- | --- | --- |
| Regresión de kilometraje | Lectura inferior a una lectura anterior o superior a una lectura posterior cronológica | `MILEAGE_INCONSISTENCY`, contexto y fechas conservados | Revisar fecha, unidad, cambio de odómetro, foto/inspección y fuente | Alto: reemplazo de tablero, error de digitación, fechas desordenadas |
| Registro duplicado | Coincidencia normalizada de título, fecha, kilometraje y organización | `DUPLICATE_RECORD` neutral, conserva ambos IDs | Confirmar si son dos líneas o repetición de importación | Medio-alto |
| Evidencia reutilizada | SHA-256 de bytes idénticos en varias evidencias del vehículo | `REUSED_EVIDENCE`, sin revelar otros vehículos | Determinar si un mismo comprobante respalda varias partidas o hubo carga repetida | Medio |
| Contradicción entre fuentes externas | Dos observaciones del mismo proveedor/tipo difieren | `SOURCE_CONFLICT`; ambas versiones se conservan | Consultar fuente original y su fecha/vigencia | Medio |
| Fuente vencida/fallida | `validUntil` vencido, más de 180 días desde consulta, o `FAILED`/`MANUAL_REQUIRED` | `STALE_SOURCE` y advertencia de no inferir ausencia | Volver a consultar por canal autorizado | Alto si hay cambios rápidos |
| Vacío documental | Más de 180 días desde el último evento Engrain no simulado | `DOCUMENTATION_GAP` | Pedir historial adicional y aclarar período sin cobertura | Alto: el vehículo puede no haber requerido servicio |
| Taller no verificado | Identidad institucional sin revisión vigente `VERIFIED` | `UNVERIFIED_WORKSHOP`; mantiene procedencia declarada del taller | Revisión fuera de banda por SUPER_ADMIN | Medio; la demora de revisión no implica falsedad |
| Intento sobre registro protegido | PUT/PATCH/DELETE directo de mantenimiento | Respuesta 409, `PROTECTED_MUTATION_ATTEMPT` y auditoría | Confirmar corrección versionada o disputa | Bajo para el evento, sin inferir intención |
| Acceso no autorizado | Identidad autenticada intenta un recurso vehicular sin grant/membresía | 404/403 según relación, `UNAUTHORIZED_ACCESS`, auditoría minimizada | Revisar patrones y revocar sesión si procede por proceso separado | Medio; puede ser error de ID |
| Hash final no coincide | Digest actual de mantenimiento finalizado no coincide con los campos persistidos | `TAMPERED_HISTORY` | Restringir cambios, comparar backups y versiones | Bajo como discrepancia técnica; no identifica causa |

## No cubierto aún

- Detección forense de retoque, composición o metadatos EXIF de facturas/fotografías.
- Validación directa de factura con emisor tributario o firma digital institucional.
- Attestation criptográfica del dispositivo OBD2 o autenticación de ECU.
- Detección estadística calibrada contra un conjunto etiquetado en Costa Rica.
- Correlación multi-vehículo de evidencia duplicada visible a un administrador sin filtración entre propietarios.
- Verificación automatizada con Registro Nacional, Hacienda, INS, DEKRA o COSEVI.

## Lenguaje permitido

Mostrar: “Hay registros con fechas/kilometrajes que requieren revisión” y explicar la comparación. Evitar: “odómetro adulterado”, “taller fraudulento”, “fraude confirmado” o “vehículo sin problemas”. Una revisión humana también conserva alcance, autor y fecha; no debe promoverse a certificación legal o mecánica.
