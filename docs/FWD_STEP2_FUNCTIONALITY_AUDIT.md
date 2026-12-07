# ENGRAIN — auditoría de funcionalidad e integración (Paso 2 FWD)

**Alcance:** revisión del frontend, rutas Express, contratos, persistencia de órdenes/mantenimientos/evidencias y reglas de acceso por propietario/taller. La revisión también considera las reglas de negocio vigentes de ENGRAIN.

**Rama de trabajo:** `ray`
**Commit de referencia al iniciar:** `48a3b2de68384dc678ce8e589143124732eabdc2`

## Inventario de dashboards

| Área / rol | Flujos y endpoints encontrados | Estado de la integración | Corrección o límite documentado |
| --- | --- | --- | --- |
| Propietario | Vehículos, consulta de vehículo, historial, mantenimiento, diagnósticos, pasaporte, estudio e inteligencia artificial; APIs bajo `/vehicles`, `/maintenance-records`, `/maintenances`, `/diagnostics`, `/passports`, `/vehicle-studies`, `/ai` | Los servicios principales llaman rutas montadas en `/api/v1`; autorizaciones de vehículo se verifican en servidor. La suite de navegador existente sustituye la API por rutas simuladas. | No se atribuye persistencia a una prueba de UI simulada. Hace falta staging seguro para demostrar cada flujo del navegador contra PostgreSQL/Supabase y recarga real. |
| Taller / administrador de taller | Vehículos autorizados, órdenes, mantenimiento, diagnósticos, configuración del taller, miembros y AI Hub | Órdenes, mantenimiento y vehículos tienen rutas reales. La configuración antes apuntaba a `GET /workshops`, `GET/PATCH /workshops/:id` y `/members` sin handlers montados. | Se añadieron esos endpoints con autorización por rol y membresía, validación Zod, auditoría del perfil y alta únicamente de una cuenta activa cuyo rol global ya sea `MECHANIC`. |
| Mecánico | Comparte las rutas de taller bajo el rol `MECHANIC`; no existe un dashboard mecánico separado en el router React | El alta de órdenes, sus cambios y evidencias usa rutas del backend con membresía y grant de servicio. | La interfaz de equipo ya no ofrece roles ficticios ni crea usuarios locales presentándolos como miembros reales. |
| Administrador de plataforma | `/admin`, usuarios, organizaciones, catálogos, gobernanza, auditoría e informes; API `/admin`, `/governance` y `/privacy` | Existen rutas protegidas y servicios reales para métricas, listados y gobernanza. Algunas acciones de catálogo son deliberadamente de consulta o revisión restringida. | No se cambió el alcance administrativo ni se infirió que un catálogo visible implique que el proveedor externo esté conectado. |
| Otros roles | `DEALERSHIP_ADMIN` y `SALES_AGENT` aparecen en el modelo; no se encontró un dashboard específico para ellos | Sus permisos están limitados por rutas y no equivalen a los portales de propietario/taller. | No se presentó una ruta de dashboard inexistente como funcionalidad disponible. |

## Hallazgos y cambios

| Hallazgo | Impacto / lógica de negocio | Corrección |
| --- | --- | --- |
| La configuración del taller consultaba endpoints que Express no montaba. | La página no podía cargar ni guardar el perfil o el equipo en modo real. | Se implementaron `GET /workshops`, `GET /workshops/:id`, `PATCH /workshops/:id`, `GET /workshops/:id/members` y `POST /workshops/:id/members`. El contrato versionado se actualizó. |
| La configuración ofrecía web, horario y especialidad sin columnas ni contrato de persistencia. | Una acción podía aparentar guardar datos descartados por el servidor. | Se retiraron esos campos del formulario y se limitó el perfil a nombre, identificación tributaria, teléfono y dirección. |
| El formulario permitía indicar nombre y rol arbitrarios para un miembro local. | Podía mostrar como real una cuenta no existente y ofrecer escalamiento de rol. | Ahora solicita correo de una cuenta activa con rol global `MECHANIC`; no crea cuentas y no acepta cuentas de propietario con elevación implícita. Duplicados activos son idempotentes. |
| `workOrderService.updateWorkOrder` rechazaba `items`, kilometraje y cambios de estado que sí están en `updateWorkOrderSchema`. | El usuario podía modificar una línea y recibir error aunque el backend ya soportara guardar esa modificación. | El servicio ahora serializa únicamente campos admitidos por `PATCH /work-orders/:id`. Se rechazan campos de UI que no tienen contrato, como presupuesto no respaldado. |
| La pantalla de órdenes mostraba presupuesto/impuesto que no formaba parte de la API real. | El importe podía parecer una cotización fiscal confirmada sin que existieran moneda, impuesto ni aprobación persistidos. | Se quitó el cálculo fiscal ficticio del flujo real; se informa sólo el subtotal derivado de líneas y se conserva la distinción demo/real. |
| La cuenta móvil decía que las notificaciones no estaban disponibles. | Ocultaba rutas reales y daba una imagen incorrecta de la funcionalidad. | La vista consulta `GET /notifications`, permite marcar como leída con `PATCH /notifications/:id/read`, y distingue carga, error, reintento y bandeja vacía. Demo no llama la API real. |
| El cliente de evidencias exponía métodos para `/evidences/upload-intents`, `POST /evidences` y `DELETE /evidences/:id` sin consumidores y sin handlers reales (la ruta diferida responde 501). | Era una promesa de API que fallaría al usarse. | Se eliminaron esos métodos sin uso. El cliente mantiene carga por `POST /work-orders/:id/evidences` y enlace privado por `GET /evidences/:id/link`; el modo demo no llama almacenamiento real. |

## Flujos con persistencia en backend

- Completar una orden ejecuta la lógica del servidor en una transacción: cierra la orden, sincroniza sus líneas y crea/reutiliza un único mantenimiento finalizado vinculado a la orden y sus evidencias. Repetir la finalización no debe duplicar el mantenimiento. Las pruebas de controlador existentes comprueban esta regla.
- Los cambios de perfil del taller sincronizan organización y taller, y escriben auditoría dentro de la misma transacción.
- El listado y detalle del taller requieren una membresía activa; miembros y órdenes se aíslan por organización/grant. El alta de mecánico requiere una cuenta preexistente con rol global `MECHANIC`.
- Las fotos y evidencias continúan usando almacenamiento privado y URLs firmadas autorizadas. No se exponen `storageKey` ni credenciales en frontend.
- El scanner sigue siendo un **simulador** claramente identificado. No se afirma conexión Bluetooth/OBD2 física y no se guarda simulación en vehículos reales.

## Pendientes de disponibilidad real

- No se ejecutó la suite `RUN_INTEGRATION_TESTS=true`: esa suite usa cuentas y datos existentes de Supabase. El `DATABASE_URL` local se identificó como remoto y sin indicador de staging; no se usó para insertar datos sintéticos.
- Playwright inicia Vite y sus pruebas existentes interceptan/mockean las rutas HTTP. Por tanto validan navegación y contrato de cliente, no escritura y lectura de Supabase tras recargar.
- Para cerrar la demostración E2E real se necesita una base Supabase/PostgreSQL de staging dedicada, migrada y con datos sintéticos. El daemon Docker no está activo y no hay `psql`/`pg_ctl` local disponibles para crear una base aislada en esta sesión.
- Recuperación de contraseña depende de que el proveedor de correo esté configurado en el entorno de despliegue; sin correo de prueba no se considera probado el ciclo de recepción del enlace.
- La aprobación digital de presupuesto del propietario, agenda/citas y push móvil no tienen un flujo completo en el contrato actual. El frontend debe conservarlos como no disponibles; no se declaran integrados.
- `/evidences/upload-intents`, `POST /evidences` y `DELETE /evidences/:id` siguen respondiendo como recursos diferidos en backend. El cliente ya no los ofrece; no forman parte de los flujos de evidencia activos.

## Pruebas

Se agregaron pruebas de servicio del taller para aislamiento por membresía, autorización de administrador, escritura transaccional/auditoría, idempotencia y bloqueo de escalamiento; pruebas de cliente para los campos reales de órdenes; y pruebas de interfaz móvil de notificaciones. Estos tests de unidad pueden usar dobles/mocks y no se describen como integración con Supabase.
