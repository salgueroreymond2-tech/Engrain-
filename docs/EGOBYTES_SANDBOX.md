# Evaluación de Egobytes para consultas vehiculares

Egobytes es un intermediario privado, no una API oficial del Registro Nacional, DEKRA, Hacienda o COSEVI. Su documentación describe características y gravámenes registrales, vencimiento de inspección de DEKRA y marchamo del INS. No se ha verificado una consulta individual oficial de COSEVI ni un acceso directo a Hacienda. Las fuentes, fechas, estimaciones y estados sin confirmar deben mantenerse separados. Una consulta no sustituye una certificación oficial.

El proveedor documenta placas ficticias `DEMO001` a `DEMO004` y `DEMO404`, y exige una clave incluso para usarlas. Los términos indican que el proveedor conserva y procesa información de consultas, que la redistribución del acceso requiere acuerdo previo y que no garantiza disponibilidad continua. Antes de habilitar uso con usuarios reales hay que revisar términos, costos, alcance, privacidad y autorización para el caso concreto.

## Preparación local

`egobytes-sandbox.ts` es una preparación aislada: permite únicamente las cinco placas ficticias y no consulta vehículos reales. Descarta propietarios, identificaciones, detalle de documentos y campos desconocidos; conserva `null` y `SIN_CONFIRMAR`; marca toda respuesta como simulada.

Se añadió por separado un flujo privado para consultas reales y PDF, documentado en `API_CONTRACT.md`. Requiere `EGOBYTES_ENABLED=true`, `EGOBYTES_API_KEY` y `EGOBYTES_REPORT_ENCRYPTION_KEY` exclusivamente en el backend. Si el VIN está pendiente y la placa y el formato coinciden, puede guardarlo en el vehículo con auditoría y procedencia; no sobrescribe VIN ni alimenta agentes, estudios compartidos o pasaportes. La consulta y el PDF requieren un vehículo accesible con permiso OWNER/MANAGE; el último resultado se conserva cifrado en el bucket privado `engrain-private-vehicle-reports`, con fecha de consulta. La clave de cifrado debe respaldarse de forma segura y no rotarse sin migrar los informes: perderla impide leerlos. No prueba titularidad registral ni sustituye una certificación.

Las pruebas unitarias usan respuestas sustituidas, no llaman al proveedor. Ejecutar desde `backend`:

```sh
npm test -- --run src/modules/external-data/providers/egobytes-sandbox.test.ts src/modules/external-data/providers/providers.test.ts
npm run build
```

Resultado informado por el usuario: la ejecución local de `DEMO001` mostró conexión correcta. El asistente no observó la respuesta directamente ni ha verificado datos reales, cobertura, historial, DEKRA o cobros con credenciales. Esta prueba no habilita la integración en producción.

La clave del proveedor no debe escribirse en el chat, repositorio ni frontend. Antes de habilitar consultas reales, revisar los términos y permisos para el uso concreto de ENGRAIN, el tratamiento de datos y los costos; los términos prohíben revender o redistribuir el acceso a la API sin acuerdo escrito. La salida del proveedor no garantiza datos correctos o completos. COSEVI y Hacienda siguen sin conexión directa.

Para ejecutar la prueba ficticia desde PowerShell en Windows, con el backend ya compilado, ejecutar desde la raíz:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\backend\scripts\test-egobytes-sandbox.ps1
```

La clave API se solicita sin mostrarla y se pasa temporalmente al proceso local; no se guarda en archivos. La salida identifica el resultado como ficticio y no muestra la clave. No pegar claves ni capturas de credenciales en el chat. Un error 401 requiere revisar que sea la clave API del proveedor, no la contraseña de su cuenta.

Fuentes: [documentación de Egobytes](https://rnp.egobytes.com/docs), [términos](https://rnp.egobytes.com/terminos), [consulta pública de infracciones COSEVI](https://www.csv.go.cr/es/consulta-infracciones-publica), [Autogestión de Hacienda](https://serviciosnet.hacienda.go.cr/autogestion/).
