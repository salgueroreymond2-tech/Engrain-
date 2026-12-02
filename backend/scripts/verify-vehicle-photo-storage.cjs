// Uses a temporary synthetic image; prints neither keys nor object names.
const { randomUUID } = require('node:crypto');
const { uploadPrivateEvidence, createPrivateEvidenceSignedUrl, deletePrivateEvidence } = require('../dist/modules/external-data/supabase-storage');
async function main() {
  const base = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const bucket = process.env.SUPABASE_STORAGE_BUCKET || 'vehicle-external-evidence';
  if (base !== 'https://ubzzgytwchotshvzchuk.supabase.co' || !key) throw new Error('Configuración incompleta');
  const headers = { apikey: key, ...(!key.startsWith('sb_secret_') ? { Authorization: `Bearer ${key}` } : {}) };
  const response = await fetch(`${base}/storage/v1/bucket/${encodeURIComponent(bucket)}`, { headers, signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`Storage respondió HTTP ${response.status}`);
  const result = await response.json();
  if (result.public !== false) throw new Error('El almacenamiento no es privado');
  const name = `engrain-storage-check/${randomUUID()}.png`;
  const image = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aG+0AAAAASUVORK5CYII=', 'base64');
  let uploaded = false;
  try {
    await uploadPrivateEvidence(name, image, 'image/png');
    uploaded = true;
    const { url } = await createPrivateEvidenceSignedUrl(name);
    if (new URL(url).origin !== new URL(base).origin) throw new Error('Enlace de otro servidor');
    const download = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!download.ok || !Buffer.from(await download.arrayBuffer()).equals(image)) throw new Error('La imagen de prueba no coincide');
  } finally {
    if (uploaded) await deletePrivateEvidence(name);
  }
  console.log('Supabase Storage: privado; carga, descarga y eliminación de imagen ficticia correctas.');
}
main().catch((error) => { console.error(`Verificación no completada: ${error.message}`); process.exitCode = 1; });
