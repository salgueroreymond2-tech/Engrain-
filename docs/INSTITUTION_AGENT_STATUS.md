# Integraciones institucionales y agentes: estado verificado

Revisión: 1 de diciembre de 2026. Esta matriz no declara disponibilidad de una API externa sin una llamada autorizada y comprobada.

## Instituciones

| Fuente | Estado en ENGRAIN | Evidencia y siguiente dependencia |
| --- | --- | --- |
| Hacienda | Consulta manual en portal; no hay adaptador automatizado por placa. | [Autogestión](https://serviciosnet.hacienda.go.cr/autogestion/) ofrece consultas de vehículos por placa. La [API pública documentada](https://api.hacienda.go.cr/docs/) describe contribuyentes, tipos de cambio, exoneraciones y otros catálogos; no se verificó ahí un endpoint de expediente o VIN por placa. Solicitar documentación específica y autorización de integración si existe. |
| INS | Existe una [especificación de Marchamo Digital MDGA en QA](https://portaldesarrollador.grupoins.com/api-details#api=qa-mdga-marchamo-digital&operation=MdgaConsultarMarchamoPorPlaca), pero ENGRAIN aún no tiene autorización, credenciales ni adaptador activo. La respuesta documenta `vehiculo.codVIN` opcional y una consulta por placa; ver [evaluación específica](INS_MARCHAMO_API_REVIEW.md). |
| DEKRA | Portal manual; no hay API de historial conectada. | [Sitio oficial](https://www.dekra.cr/es/inspeccion-vehicular/). Se requiere documentación y acceso autorizado para cualquier consulta automatizada de inspecciones. |
| COSEVI | Portal manual; no hay API de infracciones individuales conectada. | La [API de datos abiertos](https://datosabiertos.csv.go.cr/developers/) requiere clave y documenta recursos estadísticos. No acredita consultas individuales por placa. La documentación muestra ejemplos HTTP; nunca enviar una clave por HTTP sin confirmar un endpoint HTTPS oficial. |
| Registro Nacional | Consulta manual; no hay API de bienes muebles integrada. | Los [servicios oficiales](https://www.rnpdigital.com/tramites_servicios/tramitesregistros/servicios/manuales_formularios.htm) describen consultas registrales. Solicitar al Registro alcance, convenio o credenciales y documentación técnica para integración. |

No se automatizan formularios, no se eluden controles de acceso y no se inventan VIN, infracciones, pagos ni resultados de estas fuentes. Una consulta manual pendiente no significa que no existan datos.

Egobytes es un proveedor privado candidato para información registral, vencimiento de DEKRA y marchamo de INS; no representa una conexión institucional oficial. El usuario informó que la prueba local con la placa ficticia `DEMO001` mostró conexión correcta; el asistente no observó la respuesta ni verificó datos reales. El cliente sigue aislado, limitado a placas ficticias, sin ruta ni registro como proveedor. La consulta individual de COSEVI y una integración directa con Hacienda siguen sin verificarse. Ver [evaluación de Egobytes](EGOBYTES_SANDBOX.md).

## Agentes y proveedores

- El catálogo contiene 28 identificadores planificados y seis agentes conversacionales especializados. Los identificadores planificados no se consideran automáticamente implementados.
- AG-03 consulta diagnósticos autorizados y excluye simulaciones de resultados reales. AG-04 consulta programaciones guardadas: no envía avisos automáticos. AG-05 analiza cobertura y consistencia documental. AG-08 consulta estudios guardados con permiso `MANAGE` y no consulta instituciones. Las capacidades de AG-03, AG-04 y AG-08 siguen siendo parciales; AG-05 está disponible para el alcance documentado.
- AG-10 y AG-13 tienen flujos parciales propios; no se presentan como ejecución completa. Los demás identificadores planificados permanecen en desarrollo cuando no tienen una implementación verificada.
- La configuración consultada en el servicio Railway de producción no contenía variables de claves para DeepSeek, Jev o Cloudflare. Las consultas conversacionales usan la alternativa local de evidencia; Jev real requiere credencial, modelo activo en el registro y una vía de minimización aprobada. La existencia de una clave no elimina las protecciones de privacidad ni demuestra que un proveedor funcione.
- Las pruebas automáticas se ejecutaron con base aislada o simulaciones de dependencias. No equivalen a una prueba real de credenciales, cobertura de todos los agentes ni disponibilidad futura de servicios externos.

## Integración futura

Solicitar al proveedor documentación oficial, ambientes de pruebas, alcance por dato, requisitos de autorización y gestión de credenciales. Configurar secretos solo en Railway y en el backend, comprobar permisos del vehículo, límites y procedencia por fuente, probar errores y usar un entorno de pruebas antes de habilitar una integración real. Nunca pegar claves en el chat, frontend o repositorio.

Texto sugerido para consultar a cada institución:

> Estamos desarrollando ENGRAIN, una aplicación de gestión de vehículos. ¿Ofrecen una API autorizada para consultar información de un vehículo por placa, incluyendo los campos disponibles y, si corresponde, el VIN? Agradecemos documentación técnica, requisitos de acceso o convenio, condiciones de uso, límites, opciones de pruebas y contacto técnico. Las consultas se realizarían para usuarios autorizados y con controles de acceso.
