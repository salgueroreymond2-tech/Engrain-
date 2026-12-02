# ENGRAIN móvil con Capacitor para Android

El frontend incorpora navegación inferior y vistas de inicio para propietario y taller, reutilizando sus servicios y rutas. El proyecto Android de Capacitor empaqueta el mismo frontend y conserva el backend existente. La sesión nativa mantiene el token sólo en memoria y exige una API HTTPS configurada; el scanner sigue siendo una simulación identificada.

Validación y requisitos de instalación: [ANDROID.md](ANDROID.md). La compilación de React y sincronización de Capacitor se pueden ejecutar con `npm run android:sync` desde `frontend/`. La compilación Android, el emulador, la API HTTPS real, citas y notificaciones permanecen pendientes; el transporte nativo BLE es sólo un contrato.

Este archivo es un borrador para revisión, no una afirmación de que exista un pull request. El árbol contiene cambios previos sin confirmar compartidos con esta implementación: hay que revisarlos y trasladar únicamente los cambios aprobados a una rama limpia antes de crear el PR.
