// Run with Railway's environment. Never print the API key or the response body.
const { parseEgobytesReport } = require('../dist/modules/external-data/egobytes-report');
const { renderVehicleStudyPdf } = require('../dist/modules/vehicle-studies/vehicle-study.pdf');

async function main() {
  const key = process.env.EGOBYTES_API_KEY;
  if (!key) throw new Error('Falta la clave de API');
  const response = await fetch('https://rnp.egobytes.com/api/v1/vehiculos/placa/DEMO001', {
    headers: { 'X-API-Key': key, Accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) throw new Error(`Proveedor HTTP ${response.status}`);
  let parsed;
  try { parsed = parseEgobytesReport(await response.json()); } catch { throw new Error('Respuesta incompatible con el formato esperado'); }
  const data = parsed.datos;
  console.log(`Placa de ejemplo identificable: ${typeof data.vehiculo?.placa === 'string' ? 'sí' : 'no'}.`);
  const pdf = renderVehicleStudyPdf({ status: parsed.completitud || 'NO DECLARADO', isSimulated: true, createdAt: new Date(), vehicle: data.vehiculo || {}, sections: [{ key: 'MOTOR', status: 'SIMULADO', result: data.motor }, { key: 'TITULARES', status: 'SIMULADO', result: data.propietarios }, { key: 'GRAVAMENES', status: 'SIMULADO', result: data.gravamenes }, { key: 'DEKRA', status: 'SIMULADO', result: data.vencimiento_dekra }, { key: 'ESTIMACIONES', status: 'SIMULADO', result: data.estimaciones }] });
  if (!pdf.subarray(0, 5).equals(Buffer.from('%PDF-'))) throw new Error('El PDF de prueba es inválido');
  console.log('Prueba DEMO001: conexión y formato correctos; PDF de demostración generado; no se consultó ningún vehículo real.');
}

main().catch((error) => { console.error(`Prueba DEMO001 fallida: ${error.message}`); process.exitCode = 1; });
