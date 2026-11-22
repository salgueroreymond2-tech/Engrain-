# Investigación de proveedores externos (Costa Rica)

Fecha de revisión: 21 de noviembre de 2026. Este documento es una revisión de interfaces públicas y documentación oficial; no constituye autorización para automatizar ningún portal.

| Institución | Fuente oficial revisada | Hallazgo relevante | Decisión ENGRAIN |
| --- | --- | --- | --- |
| Ministerio de Hacienda | [Autogestión Tributaria](https://serviciosnet.hacienda.go.cr/autogestion/) | El formulario web solicita número, clase y, cuando aplica, código de gobierno de placa; muestra características, valor fiscal e impuesto a la propiedad. En las referencias revisadas no se identificó una API pública documentada para ENGRAIN. | `MANUAL_ONLY`; se guía al usuario al portal y se permite adjuntar el comprobante. |
| INS | [Consulta Marchamo](https://marchamo.ins-cr.com/Marchamo/ConsultaMarchamo.aspx) | El flujo oficial consulta por tipo y número de placa y ofrece adquisición de marchamo. En las referencias revisadas no se identificó una API pública documentada. | `MANUAL_ONLY`; no se envía ni persiste información personal extra. |
| DEKRA | [Inspección Vehicular DEKRA](https://www.dekra.cr/es/inspeccion-vehicular/) | El sitio oficial documenta la inspección y sus canales de cita; no expone una API pública documentada para historiales o defectos por placa. | `MANUAL_ONLY`; el resultado debe venir como documento autorizado por el usuario. |
| COSEVI | [Consulta pública de infracciones](https://www.csv.go.cr/web/guest/consulta-infracciones-publica) y [portal de desarrolladores](https://datosabiertos.csv.go.cr/developers/) | El formulario web público pide categoría, código y placa. El portal de datos abiertos describe una API REST con `auth_key`, pero la documentación revisada corresponde a datasets/estadísticas y no autoriza una consulta individual de infracciones por placa. | `REQUIRES_CREDENTIALS`, `supportsPlateLookup=false`; no se habilita una consulta individual automatizada. |
| Registro Nacional | [portal de consultas](https://consultas.registronacional.go.cr/index.htm) | Las consultas y certificaciones se administran en el portal del Registro. En las referencias revisadas no se identificó una API pública que autorice la consulta automatizada de gravámenes o titularidad. | `REQUIRES_AGREEMENT`; se requiere convenio, credenciales y revisión legal antes de cualquier adaptador real. |

## Reglas no negociables

- No se hace scraping, automatización de navegador, evasión de CAPTCHA, uso de credenciales de usuarios ni consumo de endpoints no documentados.
- Que un dato pueda verse en un portal no significa que pueda recolectarse, reutilizarse o publicarse mediante API.
- Titularidad, identificaciones personales y datos financieros se tratan como sensibles. ENGRAIN no almacena credenciales de portales de usuarios.
- Antes de habilitar un adaptador real se debe registrar el contrato, alcance de datos, base legal, límites, sandbox, responsable y método de revocación.

Los enlaces se conservan como referencia operacional. El estado en tiempo de ejecución se expone por `GET /api/v1/external-providers`.
