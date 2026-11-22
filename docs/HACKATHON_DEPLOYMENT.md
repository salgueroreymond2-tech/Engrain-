# ENGRAIN — guía de despliegue para el hackatón

Esta guía prepara la aplicación para una demostración pública. No contiene credenciales ni confirma que el sistema esté desplegado: la publicación y las pruebas desde Internet deben realizarse en el proveedor elegido.

## Componentes

- Frontend: aplicación Vite/React en frontend/.
- Backend: API Express en backend/, bajo /api/v1.
- Base de datos: PostgreSQL administrado según la configuración vigente del backend.

El frontend y el backend pueden desplegarse por separado. No se debe desactivar autenticación, CORS ni las rutas protegidas para una demo.

## Variables del frontend

Copiar frontend/.env.example a un archivo local o a las variables del proveedor:

    VITE_API_BASE_URL=https://api.example.com/api/v1
    VITE_PUBLIC_APP_URL=https://frontend.example.com
    VITE_ENABLE_MOCK_FALLBACK=false

VITE_PUBLIC_APP_URL debe ser el origen HTTPS real donde se sirve el frontend, sin inventar un dominio. El QR sólo se muestra como compartible cuando esa variable es HTTPS y no apunta a localhost, 127.0.0.1 ni a una red privada.

No coloque secretos, JWT, refresh tokens, claves de base de datos ni claves de proveedores en variables VITE_*: Vite las expone al navegador.

## Variables del backend

Usar backend/.env.example como referencia. Configurar en el proveedor:

- DATABASE_URL y migraciones Prisma.
- JWT_ACCESS_SECRET y JWT_REFRESH_SECRET aleatorios y exclusivos de producción.
- CORS_ORIGIN igual al origen HTTPS del frontend.
- URL y credenciales de proveedores sólo en el backend.

No se modificaron contratos ni configuración del backend en esta preparación.

## Build y publicación del frontend

Desde la raíz:

    npm install
    npm --prefix frontend install
    npm --prefix frontend run lint
    npm --prefix frontend run test
    npm --prefix frontend run build
    npm --prefix frontend run preview

Publicar el contenido generado en frontend/dist/. El proveedor debe servir index.html como fallback para rutas SPA, especialmente /login, /register, /owner, /workshop y /passport/:token.

La ruta /passport/:token debe poder recargarse directamente sin autenticación cuando el token y la privacidad lo permitan.

## Verificación del QR

1. Desplegar primero el frontend en HTTPS.
2. Configurar VITE_PUBLIC_APP_URL con ese origen exacto.
3. Ejecutar nuevamente el build y publicar dist/.
4. Abrir el pasaporte desde el dashboard.
5. Confirmar que el texto del enlace y el destino codificado por el QR coincidan.
6. Escanear desde un celular usando datos móviles o una red distinta.
7. Confirmar que la página pública carga, respeta privacidad y que un enlace revocado no expone información.

Sin VITE_PUBLIC_APP_URL, el entorno local conserva “Abrir local” y muestra una explicación; no presenta un QR compartible.

## Recorrido de demostración

- Visitante: landing → Iniciar sesión o Registrarse → pasaporte demo.
- Propietario: login → vehículos → pasaporte → copiar enlace/QR → logout.
- Taller: login → dashboard → órdenes → búsqueda/filtros → logout.
- Demo: verificar que los datos estén identificados como demo y no presentarlos como lecturas OBD2 reales.

Las cuentas demo, mocks y fallback local no sustituyen una prueba real contra la API.

## Pruebas

Vitest y Playwright están separados:

    npm --prefix frontend run test
    npm --prefix frontend run test:e2e

Vitest excluye frontend/e2e/. Playwright requiere que sus navegadores estén instalados y que el servidor configurado pueda iniciar.

También revisar manualmente 320, 360, 375, 390, 414, 430, 768, 1024, 1366 y 1440 px, ambos temas, teclado, zoom y cámara/QR. No declarar pruebas físicas de Android o iPhone si no se ejecutaron.

## Solución de problemas y rollback

- QR ausente: comprobar VITE_PUBLIC_APP_URL, que sea HTTPS y reconstruir el frontend.
- Recarga 404: configurar el fallback SPA del proveedor.
- API bloqueada: comprobar CORS_ORIGIN, VITE_API_BASE_URL y HTTPS.
- Pasaporte revocado: generar un nuevo enlace; no reutilizar el token anterior.
- Rollback: volver al artefacto anterior del proveedor y conservar las variables de entorno compatibles. No borrar datos ni ejecutar migraciones destructivas como parte del rollback.
