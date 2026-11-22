# ENGRAIN OBD2 móvil real

## Estado actual

ENGRAIN no declara compatibilidad física todavía. El adaptador ELM327 no tiene fabricante, firmware ni UUID GATT confirmados. El backend ya rechaza proveedores físicos no verificados y conserva `isSimulated`, `recordSource` y `physicalConnectionVerified`.

## Arquitectura preparada

La capa `frontend/src/services/obd` separa la interfaz del transporte:

`ObdTransport` → `ObdService` → parser ELM327 → endpoint autenticado de diagnósticos.

El parser es de solo lectura y cubre como base:

- DTC almacenados (`03`).
- RPM (`010C`).
- Velocidad (`010D`).
- Temperatura del refrigerante (`0105`).
- Mapa de PIDs soportados.

La capa de transporte no inventa UUID ni identifica cualquier ELM327 como compatible. Cada perfil deberá aportar UUID, características de escritura/notificación, delimitador y evidencia de prueba del modelo concreto.

## Android e iPhone

Para iPhone se requiere BLE mediante una aplicación nativa o Capacitor; Web Bluetooth no es una base multiplataforma suficiente. Para Android también se debe validar BLE frente a Bluetooth clásico SPP: no son intercambiables.

Capacitor y `@capacitor-community/bluetooth-le` quedan pendientes hasta conocer el adaptador. No se instalaron para evitar fijar una arquitectura o UUID sin evidencia.

## Flujo físico previsto

1. Solicitar permiso Bluetooth.
2. Buscar dispositivos BLE.
3. Mostrar solo perfiles no verificados como “compatibilidad pendiente”.
4. Conectar al dispositivo seleccionado.
5. Inicializar ELM327 (`ATZ`, `ATE0`) mediante el perfil validado.
6. Confirmar respuesta de la ECU, distinta de la conexión BLE.
7. Leer únicamente DTC/PIDs compatibles.
8. Asociar al vehículo autorizado y persistir mediante el servicio backend existente.

No se implementa borrado de DTC ni escritura de ECU.

## Pruebas

El parser tiene pruebas con respuestas ELM327 simuladas. Faltan pruebas con el adaptador, vehículo, permisos BLE, desconexiones y ECU reales.
