const { randomUUID } = require('node:crypto');
const bucket = 'engrain-private-vehicle-reports';
async function main() {
  const base = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (base !== 'https://ubzzgytwchotshvzchuk.supabase.co' || !key) throw new Error('Configuración Supabase no disponible');
  const root = `${base}/storage/v1`;
  const headers = { apikey: key, ...(!key.startsWith('sb_secret_') ? { Authorization: `Bearer ${key}` } : {}) };
  const call = async (path, init = {}) => fetch(`${root}${path}`, { ...init, headers: { ...headers, ...init.headers }, redirect: 'error', signal: AbortSignal.timeout(15000) });
  const listing = await call(`/bucket?limit=100&search=${bucket}`);
  if (!listing.ok) throw new Error(`Consulta de almacenamiento HTTP ${listing.status}`);
  const buckets = await listing.json();
  if (!Array.isArray(buckets)) throw new Error('Lista de almacenamiento inválida');
  let existing = buckets.find((entry) => entry.id === bucket);
  if (!existing) {
    const created = await call('/bucket', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: bucket, name: bucket, public: false, file_size_limit: 1000000, allowed_mime_types: ['application/octet-stream'] }) });
    if (!created.ok) throw new Error(`Creación de almacenamiento HTTP ${created.status}`);
    const checked = await call(`/bucket/${bucket}`);
    if (!checked.ok) throw new Error('No se pudo comprobar el almacenamiento creado');
    existing = await checked.json();
  }
  if (existing.public !== false || (Array.isArray(existing.allowed_mime_types) && !existing.allowed_mime_types.includes('application/octet-stream'))) throw new Error('El espacio existente no cumple los requisitos de privacidad');
  const path = `check/${randomUUID()}.bin`;
  let created = false;
  try {
    for (const value of ['synthetic-1', 'synthetic-2']) {
      const upload = await call(`/object/${bucket}/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'x-upsert': 'true' }, body: value });
      if (!upload.ok) throw new Error(`Prueba de guardado HTTP ${upload.status}`);
      created = true;
    }
    const read = await call(`/object/authenticated/${bucket}/${path}`);
    if (!read.ok || (await read.text()) !== 'synthetic-2') throw new Error('Prueba de lectura y actualización fallida');
    const missing = await call(`/object/authenticated/${bucket}/check/missing-${randomUUID()}.bin`);
    const missingBody = await missing.json().catch(() => ({}));
    if (missing.ok || !(missing.status === 404 || missingBody.statusCode === '404' || missingBody.code === 'NoSuchKey' || missingBody.error === 'not_found')) throw new Error('No se pudo verificar la respuesta para un informe inexistente');
    console.log(`Objeto ausente: HTTP ${missing.status}; código ${typeof missingBody.code === 'string' ? missingBody.code : 'no indicado'}; comprobado sin consultar datos reales.`);
  } finally {
    if (created) {
      const removed = await call(`/object/${bucket}`, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: [path] }) });
      if (!removed.ok) throw new Error('No se pudo eliminar el archivo de prueba');
    }
  }
  console.log('Almacenamiento privado comprobado: creación, actualización, lectura y eliminación.');
}
main().catch((error) => { console.error(`No se pudo preparar el almacenamiento: ${error.message}`); process.exitCode = 1; });
