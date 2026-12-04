# Evaluación de API INS Marchamo Digital MDGA

Revisión: 1 de diciembre de 2026. Fuente: [ficha oficial de consulta por TCD](https://portaldesarrollador.grupoins.com/api-details#api=qa-mdga-marchamo-digital&operation=MdgaConsultarMarchamoPorTcd), [consulta por placa](https://portaldesarrollador.grupoins.com/api-details#api=qa-mdga-marchamo-digital&operation=MdgaConsultarMarchamoPorPlaca) y [guía oficial de autenticación](https://portaldesarrollador.grupoins.com/content/html_widgets/va2cd.html).

## Hallazgos

- El endpoint `GET /qa/marchamodigital/mdga/v1/consultarportcd?codTcd=...` busca mediante el código de la Tarjeta de Circulación Digital activa, identificado en la ficha como QR o etiqueta NFC. No es el número de placa.
- La misma ficha documenta `GET /qa/marchamodigital/mdga/v1/consultarporplaca` con `clasePlaca`, `numPlaca` y `codGobierno` como parámetros requeridos. Verificar con el INS sus valores válidos para cada tipo de placa; ENGRAIN actualmente almacena una placa libre y no necesariamente tiene los tres componentes.
- La respuesta `200` documenta `vehiculo.codVIN`. Es opcional y puede ser `null`; también se documentan campos separados de chasis y serie, que no deben tratarse automáticamente como VIN ISO válido. La ficha incluye información identificatoria de propietarios que ENGRAIN debe minimizar y no enviar a agentes o proveedores de IA.
- La documentación dirige el servicio a oficiales de tránsito y otros consumidores autorizados. El portal general describe OAuth 2.0 `client_credentials`, token Bearer y clave de suscripción suministrados por INS. El endpoint compartido respondió `401 SubscriptionKeyNotFound` sin credenciales; no se realizó una consulta de datos reales ni se comprobó una respuesta 200.
- El host y la ruta compartidos corresponden al ambiente de integración/QA. No usarlos con datos reales ni extrapolar la URL de producción: el portal muestra información de ambientes y la ficha indica que el equipo de APIM confirma la ruta exacta durante la incorporación.

## Pasos antes de conectar ENGRAIN

1. Solicitar al equipo de Marchamo Digital autorización para la consulta por placa, especificación OpenAPI vigente, significado y valores de clase y código, condiciones de uso y datos ficticios de QA. Confirmar acceso y ruta de producción por separado.
2. Obtener y administrar `client_id`, `client_secret`, clave de suscripción y alcance habilitado directamente con INS; solo en secretos del backend, nunca en el frontend, repositorio o chat.
3. Implementar el adaptador de solo lectura en el backend con destinos HTTPS verificados, autenticación de servidor, validación estricta de respuesta, timeout, límites, manejo de errores y autorización del vehículo. Registrar únicamente campos mínimos y procedencia; no registrar ni enviar datos personales o secretos a agentes externos.
4. En pruebas aisladas, verificar VIN presente, nulo, inválido, discrepante y placa ambigua, además de 401, 403, 404, 429 y errores de servicio. No producir éxito simulado ante una falla ni completar un VIN cuando la fuente no lo devuelve.
5. Antes de usar el VIN en la ficha, verificar la correspondencia del vehículo, mostrar la fuente y permitir revisión humana. Un resultado del INS no sustituye por sí solo la comprobación legal de titularidad.

La integración todavía no está habilitada: no hay credenciales ni respuesta autorizada verificadas para ENGRAIN. Los nombres y ejemplos de la ficha no son evidencia de que un vehículo determinado tenga marchamo, VIN o inscripción válidos.

## API de características de vehículo asegurado

La [ficha oficial de `ConsultarCaracteristicasVehiculo`](https://portaldesarrollador.grupoins.com/api-details#api=api-de-administracion-de-bien-asegurado&operation=ConsultarCaracteristicasVehiculo) documenta `POST /bienasegurado/v1/consultas/caracteristicasvehiculo`, una consulta de características habilitada para socios de negocio. La [guía oficial del INS](https://portaldesarrollador.grupoins.com/use-cases-ventagenerales) la sitúa antes de la cotización de seguros y señala que las tres entradas son obligatorias.

- El cuerpo JSON requiere `codigoGobierno`, `codigoClasePlaca` y `numeroPlaca`; la guía indica enviar `soaAdicional` con valor `"1"`. Los códigos deben obtenerse de los catálogos oficiales y no adivinarse a partir de una placa libre.
- La respuesta documenta `indicadorDatosEncontrados`, marca, estilo, año de fabricación, color, `numeroChasis` y **`numeroVin`**. El VIN está marcado como no obligatorio: puede faltar y no debe sustituirse automáticamente por el chasis o la serie. El año de fabricación no debe asumirse como año modelo sin confirmación.
- La respuesta también puede contener nombre e identificación del propietario y datos de pólizas y pagos. En una eventual integración deben descartarse los datos no necesarios y evitar almacenarlos o enviarlos a agentes externos.
- Una solicitud `POST` con cuerpo vacío y sin credenciales respondió `401 SubscriptionKeyNotFound`; no se probaron vehículos ni se verificó una respuesta exitosa. El `404` que devuelve una solicitud `GET` a la misma URL no determina que el endpoint esté caído, ya que la operación documentada es `POST`.
- El portal indica que está habilitada para socios de negocio en general. Haber creado una cuenta no confirma que ENGRAIN tenga suscripción, credenciales, alcance o autorización para esta operación. Solicitar confirmación al INS y probar primero con datos ficticios autorizados.

## Paquetes de fiscalización offline MDPF

La [ficha de descarga](https://portaldesarrollador.grupoins.com/api-details#api=qa-mdpf-paquetes-de-fiscalizaci-n-offline&operation=MdgaDescargarPaqueteFiscalizacion) describe un servicio de sincronización de paquetes para equipos de fiscalización de COSEVI. No es una consulta individual por placa.

- `GET /qa/marchamodigital/mdpf/v1/listarfiscalizacion` devuelve metadatos de paquetes vigentes, incluyendo `paqueteId`, tipo, vigencia, tamaño y hash SHA-256.
- `GET /qa/marchamodigital/mdpf/v1/descargarfiscalizacion?paqueteId=...` devuelve una redirección a un archivo comprimido `.ndjson.gz` mediante una URL firmada de corta duración. La ficha menciona un paquete completo aproximado de 190 MB; la descarga se debe contrastar con el hash del manifiesto.
- Las dos operaciones documentan alcances OAuth separados, además de la clave de suscripción. La prueba sin credenciales devolvió `401 SubscriptionKeyNotFound`; no se descargó ningún paquete real.
- La ficha consultada no especifica los campos de cada línea del archivo ni permite confirmar si incluye VIN. El ejemplo de `numRegistros` y tamaño es ilustrativo, no una medición de un paquete real.
- Antes de automatizar o conservar un paquete sería imprescindible confirmar con INS la autorización, el esquema, el alcance y las condiciones de acceso y protección. La consulta individual MDGA por placa, cuyo `vehiculo.codVIN` es opcional, es la candidata más directa para buscar un VIN concreto si se concede acceso.
