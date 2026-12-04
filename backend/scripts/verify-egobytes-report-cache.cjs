// End-to-end storage check with fictitious data and no provider requests.
const { randomBytes } = require('node:crypto');
const { readSavedReport, saveReport } = require('../dist/modules/external-data/egobytes-report-cache');
const id = `test${randomBytes(12).toString('hex')}`;
const report = { reportId: randomBytes(32).toString('hex'), checkedAt: new Date().toISOString(), plate: 'TEST001', plateClass: 'particular', data: { datos: { vehiculo: { placa: 'TEST001', marca: 'FICTICIA' }, propietarios: [{ nombre: 'DATO FICTICIO' }] }, completitud: 'completa' } };
async function main() {
  let saved = false;
  try {
    if (await readSavedReport(id) !== null) throw new Error('La prueba no está aislada');
    await saveReport(id, report); saved = true;
    const loaded = await readSavedReport(id);
    if (loaded?.data?.datos?.propietarios?.[0]?.nombre !== 'DATO FICTICIO') throw new Error('El informe no se recuperó correctamente');
    await saveReport(id, { ...report, data: { ...report.data, completitud: 'parcial' } });
    if ((await readSavedReport(id))?.data?.completitud !== 'parcial') throw new Error('El informe no se actualizó correctamente');
  } finally {
    if (saved) {
      const base = process.env.SUPABASE_URL; const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
      if (base !== 'https://ubzzgytwchotshvzchuk.supabase.co' || !key) throw new Error('No se puede limpiar la prueba');
      const response = await fetch(`${base}/storage/v1/object/engrain-private-vehicle-reports`, { method: 'DELETE', headers: { apikey: key, ...(!key.startsWith('sb_secret_') ? { Authorization: `Bearer ${key}` } : {}), 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: [`vehicles/${id}/latest.bin`] }), signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw new Error('No se pudo limpiar la prueba');
    }
  }
  console.log('Informe ficticio cifrado: guardado, lectura, actualización y limpieza correctos.');
}
main().catch((error) => { console.error(`Prueba no completada: ${error.message}`); process.exitCode = 1; });
