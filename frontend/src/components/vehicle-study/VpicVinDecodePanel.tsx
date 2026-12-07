import { useState } from 'react';
import { ExternalLink, ScanSearch } from 'lucide-react';
import { apiClient } from '../../lib/api-client';
import { Button } from '../ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card';

type Decode = {
  provider: string;
  sourceUrl: string;
  queriedAt: string;
  requestedModelYear: number;
  status: 'DECODED' | 'PARTIAL' | 'NO_DATA';
  make: string | null;
  model: string | null;
  modelYear: string | null;
  bodyClass: string | null;
  manufacturer: string | null;
  engineCylinders: string | null;
  displacementL: string | null;
  fuelTypePrimary: string | null;
  plantCountry: string | null;
  providerErrorCode: string | null;
  providerMessage: string | null;
  limitation: string;
};

const fields: Array<[keyof Decode, string]> = [
  ['make', 'Marca'], ['model', 'Modelo'], ['modelYear', 'Año decodificado'], ['bodyClass', 'Carrocería'],
  ['manufacturer', 'Fabricante'], ['engineCylinders', 'Cilindros'], ['displacementL', 'Cilindrada (L)'],
  ['fuelTypePrimary', 'Combustible'], ['plantCountry', 'País de fabricación'],
];

export const VpicVinDecodePanel = ({ vehicleId, vin, modelYear, isDemo }: { vehicleId: string; vin?: string | null; modelYear: number; isDemo: boolean }) => {
  const [result, setResult] = useState<Decode | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const query = async () => {
    setBusy(true);
    setError('');
    try {
      setResult(await apiClient<Decode>(`/vehicles/${vehicleId}/vin-decode`, { method: 'POST', body: JSON.stringify({}) }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo consultar NHTSA vPIC.');
    } finally {
      setBusy(false);
    }
  };

  return <Card>
    <CardHeader>
      <div>
        <CardTitle>Decodificación del VIN</CardTitle>
        <p className="mt-1 text-xs text-graphite-400">Consulta externa a NHTSA vPIC · sin clave API</p>
      </div>
      <ScanSearch className="h-5 w-5 text-primary" aria-hidden="true" />
    </CardHeader>
    <CardContent className="space-y-4">
      <p className="text-sm text-graphite-500">Al consultar, ENGRAIN envía el VIN y el año indicado a NHTSA para solicitar datos declarados por fabricantes. No envía la placa, los datos del propietario ni información de la cuenta. El VIN identifica el vehículo.</p>
      <Button type="button" variant="secondary" onClick={() => void query()} isLoading={busy} disabled={!vin || isDemo || busy}>
        {result ? 'Actualizar datos del VIN' : 'Consultar datos del VIN'}
      </Button>
      {!vin && <p className="text-sm text-graphite-500" role="status">Guarda un VIN de 17 caracteres para habilitar la consulta.</p>}
      {isDemo && <p className="text-sm text-amber-700" role="status">La consulta externa está deshabilitada en modo demostración.</p>}
      {busy && <p className="text-sm text-graphite-500" role="status">Consultando NHTSA vPIC…</p>}
      {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
      {result && <section aria-live="polite" className="space-y-3">
        <p className="text-xs text-graphite-500">Fuente: {result.provider} · Consultado: {new Date(result.queriedAt).toLocaleString('es-CR')} · Año enviado: {result.requestedModelYear}</p>
        {result.status === 'NO_DATA' ? <p className="rounded-lg bg-secondary-50 p-3 text-sm text-graphite-600">NHTSA vPIC no devolvió datos decodificables para este VIN y año. {result.providerMessage || ''}</p> : <dl className="grid gap-2 sm:grid-cols-2">{fields.filter(([key]) => result[key] !== null && result[key] !== '').map(([key, label]) => <div key={key} className="flex flex-col rounded-lg bg-secondary-50 p-3"><dt className="text-xs text-graphite-500">{label}</dt><dd className="break-words text-sm font-medium text-ink">{result[key]}</dd></div>)}</dl>}
        {result.status === 'PARTIAL' && <p className="text-sm text-amber-700">La respuesta del fabricante fue parcial. {result.providerMessage || ''}</p>}
        <p className="text-xs text-graphite-500">{result.limitation}</p>
        <a className="inline-flex items-center gap-1 text-xs font-semibold text-primary underline" href={result.sourceUrl} target="_blank" rel="noopener noreferrer">Documentación del proveedor <ExternalLink className="h-3 w-3" aria-hidden="true" /></a>
      </section>}
    </CardContent>
  </Card>;
};
