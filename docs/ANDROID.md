# ENGRAIN en Android

El proyecto Android vive en `frontend/android` y utiliza el frontend React existente con Capacitor 7. El backend sigue siendo el Express existente; no hay un segundo servidor. Identificador inicial: `com.engrain.mobile`.

## Requisitos

- Node.js 20 o superior; el equipo de desarrollo usó Node 22.
- Android Studio Ladybug 2024.2.1 o posterior, JDK 21, SDK de Android API 35, herramientas de compilación, Platform Tools y Android Emulator. El JDK se puede seleccionar desde Android Studio.
- Una imagen de emulador o un teléfono de pruebas. El proyecto generado usa `minSdkVersion 23`, `compileSdkVersion 35` y `targetSdkVersion 35`; la compatibilidad concreta de dispositivos requiere pruebas.

## Preparar la aplicación

En PowerShell, desde la raíz del repositorio:

```powershell
cd frontend
npm install
npm run android:sync
npm run android:open
```

La sincronización compila React y copia los recursos a Android. Repetila después de cambiar código web o la configuración. También podés abrir la carpeta `frontend/android` desde Android Studio con **Open**.

En Android Studio, esperá a que termine la sincronización Gradle. En **Tools → Device Manager**, creá un dispositivo virtual con una imagen Android instalada, seleccioná el emulador y pulsá **Run**. Para un teléfono autorizado, activá las opciones de desarrollador y depuración USB, conectalo y seleccioná el dispositivo en Android Studio; aceptá la autorización de depuración en el teléfono y pulsá **Run**. La instalación de prueba se compila y firma con la configuración de depuración de Android Studio; no es un paquete de publicación.

## API y sesión

El modo demostración funciona sin backend y se identifica como simulado. Para usar cuentas reales hace falta un backend HTTPS con certificado válido y una URL pública que termine en `/api/v1`. Antes de sincronizar, configurá en la misma terminal, por ejemplo:

```powershell
$env:VITE_API_BASE_URL = 'https://api.ejemplo.com/api/v1'
npm run android:sync
```

El dominio anterior es un ejemplo y debe sustituirse por el backend real. La URL se incorpora al paquete y no debe contener claves ni credenciales. El backend debe permitir el origen `https://app.engrain.local` en `CORS_ORIGIN`, además de los orígenes web autorizados; ese origen corresponde al WebView de esta aplicación, no a una URL pública de acceso. No usar `*` ni desactivar CORS. Sin HTTPS configurado, las llamadas de la app nativa fallan con un mensaje explícito. La URL local del equipo `localhost` no apunta al backend de la computadora desde el emulador.

En Android, el token de acceso se mantiene únicamente en memoria; no se escribe en `localStorage` ni `sessionStorage`, y al cerrar el proceso hay que iniciar sesión nuevamente. No se implementó almacenamiento persistente en Android Keystore. Las autorizaciones se comprueban en el backend. El backup Android y el tráfico HTTP en claro están deshabilitados.

## Identificador y archivos

Para cambiar el identificador antes de distribuir la aplicación, actualizar `appId` en `frontend/capacitor.config.ts`, `namespace` y `applicationId` en `frontend/android/app/build.gradle`, y el paquete/ruta de `MainActivity.java` y referencias Android relacionadas. Repetir la sincronización y probar una instalación limpia; cambiar el ID identifica una aplicación distinta para Android. No versionar `local.properties`, archivos de firma, credenciales ni `google-services.json`.

## Alcance y límites

- Las pantallas móviles reutilizan rutas y servicios web; el propietario puede consultar su garaje, scanner, historial, mantenimiento, compartición y asistente; el taller puede consultar órdenes, vehículos autorizados y diagnósticos compartidos. El perfil muestra el usuario de la sesión.
- Citas y notificaciones todavía no tienen una integración funcional; la pantalla lo indica. No hay push ni se crean citas de prueba.
- El Scanner es un simulador etiquetado. `NativeBleReadOnlyAdapter` es sólo un contrato TypeScript: no existe plugin nativo BLE incorporado ni conexión de hardware verificada. No hay operaciones de escritura sobre el vehículo.
- No se ha generado iOS. La interfaz TypeScript y el código web se pueden compartir cuando se añada la plataforma y se revisen sus requisitos.
- En este equipo no se detectó Android Studio, JDK, SDK o emulador. `npm run android:sync` pasó, pero la compilación Gradle, instalación y ejecución nativa todavía no se han verificado. Las capturas web móviles no son capturas de Android.
- La API HTTPS de despliegue, sus CORS y el login nativo real requieren configuración y una prueba de extremo a extremo en el entorno destino.

## Comprobaciones realizadas

El 27 de noviembre de 2026 pasaron la compilación de React y `cap sync android`, 38 pruebas de frontend y cuatro recorridos Chromium: propietario móvil, taller móvil, selección de portal según el rol devuelto por el servidor y el flujo web de compartir/revocar un diagnóstico simulado. Las respuestas de login de la prueba de roles fueron simuladas. Estas comprobaciones no sustituyen una compilación Android ni prueban una API HTTPS real.

Capturas reales del frontend web en viewport móvil y modo demostración: [propietario](mobile/propietario-web.png), [scanner](mobile/scanner-web.png) y [taller](mobile/taller-web.png). Son capturas de Chromium, no de un emulador Android.

Referencias: [Capacitor 7: requisitos Android](https://capacitorjs.com/docs/updating/7-0), [Android en Capacitor](https://capacitorjs.com/docs/android).
