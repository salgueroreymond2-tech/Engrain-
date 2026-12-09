import { useEffect, useRef, useState } from 'react';
import { apiClient, apiClientPdf } from '../../lib/api-client';
import { Button } from '../ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card';

type Values = Record<string, unknown>;
type VinState = { vinSaveStatus?: 'PENDING_SAVE' | 'SAVED' | 'ALREADY_SET' | 'NOT_AVAILABLE' | 'INVALID' | 'CONFLICT' | 'SAVE_FAILED'; savedVin?: string };
type Report = VinState & { reportId: string; checkedAt: string; completeness: string | null; charged: boolean | null; report: Values; plateClass?: string };
const object = (value: unknown): Values => value && typeof value === 'object' && !Array.isArray(value) ? value as Values : {};
const shown = (value: unknown): string => value === null || value === undefined || value === '' ? 'No disponible' : typeof value === 'boolean' ? value ? 'Sí' : 'No' : String(value);
const label: Record<string, string> = { marca: 'Marca', estilo: 'Modelo / estilo', ano_fabricacion: 'Año de fabricación', vin: 'VIN', color: 'Color', valor_hacienda: 'Valor fiscal informado', numero_motor: 'Número de motor', modelo: 'Modelo de motor', cilindrada: 'Cilindrada', cilindros: 'Cilindros', combustible: 'Combustible', potencia: 'Potencia', nombre: 'Nombre', tipo_identificacion: 'Tipo de identificación', numero_identificacion: 'Identificación', posee: 'Registros informados', tipo: 'Tipo', descripcion: 'Descripción', tomo: 'Tomo', asiento: 'Asiento', secuencia: 'Secuencia', fecha: 'Fecha', fecha_inclusion: 'Fecha de inclusión', fecha_levantamiento: 'Fecha de levantamiento', autoridad_judicial: 'Autoridad judicial', boleta: 'Boleta', en_tramite: 'En trámite', estado: 'Estado', calculada_el: 'Fecha de registro', nota: 'Observación', anio: 'Año de estimación', total: 'Total estimado', moneda: 'Moneda', referencial: 'Referencial' };
const Rows = ({ value }: { value: unknown }) => {
  const data = object(value);
  const entries = Object.entries(data).filter(([key, val]) => key !== 'items' && val !== undefined);
  if (!entries.length) return <p className="text-sm text-graphite-400">No disponible.</p>;
  return <dl className="space-y-1">{entries.map(([key, val]) => <div className="flex flex-wrap justify-between gap-x-4 text-sm" key={key}><dt className="text-graphite-400">{label[key] ?? key}</dt><dd className="text-right text-platinum">{shown(val)}</dd></div>)}</dl>;
};
const Section = ({ title, value, description }: { title: string; value: unknown; description?: string }) => {
  const data = object(value);
  const items = Array.isArray(data.items) ? data.items : [];
  return <section className="space-y-2 rounded-xl border border-graphite-700/70 bg-carbon-900/60 p-4"><h4 className="font-semibold text-platinum">{title}</h4>{description && <p className="text-xs text-graphite-400">{description}</p>}<Rows value={value} />{items.map((item, index) => <div key={index} className="border-t border-graphite-700 pt-2"><Rows value={item} /></div>)}</section>;
};

export const EgobytesReportPanel = ({ vehicleId, plate, isDemo, onVinSaved }: { vehicleId: string; plate?: string | null; isDemo: boolean; onVinSaved?: (vin: string) => void }) => {
  const [plateClass, setPlateClass] = useState('');
  const [result, setResult] = useState<Report | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadingSaved, setLoadingSaved] = useState(!isDemo);
  const [error, setError] = useState('');
  const currentVehicleRef = useRef(vehicleId);
  useEffect(() => { currentVehicleRef.current = vehicleId; }, [vehicleId]);
  const onVinSavedRef = useRef(onVinSaved);
  useEffect(() => { onVinSavedRef.current = onVinSaved; }, [onVinSaved]);
  useEffect(() => {
    let active = true;
    setResult(null); setPlateClass(''); setError('');
    if (isDemo) { setLoadingSaved(false); return () => { active = false; }; }
    setLoadingSaved(true);
    apiClient<{ saved: Report | null }>(`/vehicles/${vehicleId}/egobytes-report`)
      .then(async ({ saved }) => {
        if (!active) return;
        setResult(saved);
        if (saved?.plateClass) setPlateClass(saved.plateClass);
        if (saved?.vinSaveStatus === 'PENDING_SAVE') {
          try {
            const state = await apiClient<VinState>(`/vehicles/${vehicleId}/egobytes-report/sync-vin`, { method: 'POST', body: JSON.stringify({}) });
            if (!active) return;
            setResult({ ...saved, ...state });
            if (state.savedVin) onVinSavedRef.current?.(state.savedVin);
          } catch { if (active) setResult({ ...saved, vinSaveStatus: 'SAVE_FAILED' }); }
        } else if (saved?.savedVin) onVinSavedRef.current?.(saved.savedVin);
      })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : 'No se pudo cargar la información guardada.'); })
      .finally(() => { if (active) setLoadingSaved(false); });
    return () => { active = false; };
  }, [vehicleId, isDemo]);
  const query = async () => {
    setBusy(true); setError('');
    try {
      const received = await apiClient<Report>(`/vehicles/${vehicleId}/egobytes-report`, { method: 'POST', body: JSON.stringify({ plateClass }) });
      if (currentVehicleRef.current !== vehicleId) return;
      setResult(received);
      if (received.savedVin) onVinSavedRef.current?.(received.savedVin);
    }
    catch (cause) { if (currentVehicleRef.current === vehicleId) setError(cause instanceof Error ? cause.message : 'No se pudo completar la consulta.'); }
    finally { if (currentVehicleRef.current === vehicleId) setBusy(false); }
  };
  const retryVin = async () => {
    if (!result) return;
    setBusy(true); setError('');
    try {
      const state = await apiClient<VinState>(`/vehicles/${vehicleId}/egobytes-report/sync-vin`, { method: 'POST', body: JSON.stringify({}) });
      if (currentVehicleRef.current !== vehicleId) return;
      setResult({ ...result, ...state });
      if (state.savedVin) onVinSavedRef.current?.(state.savedVin);
    } catch { if (currentVehicleRef.current === vehicleId) setError('No se pudo sincronizar el VIN guardado. La información registral se conserva.'); }
    finally { if (currentVehicleRef.current === vehicleId) setBusy(false); }
  };
  const download = async () => {
    if (!result) return;
    setBusy(true); setError('');
    try {
      const blob = await apiClientPdf(`/vehicles/${vehicleId}/egobytes-report/pdf`, { reportId: result.reportId });
      const url = URL.createObjectURL(blob); const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'engrain-reporte-vehicular.pdf'; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo descargar el PDF.'); }
    finally { setBusy(false); }
  };
  const data = result?.report; const estimates = object(data?.estimaciones); const vehicle = object(data?.vehiculo);
  return <Card><CardHeader><div><CardTitle>Información registral del vehículo</CardTitle><p className="mt-1 text-xs text-graphite-400">Consulta privada a través de Egobytes</p></div></CardHeader><CardContent className="space-y-4">
    <p className="text-sm text-graphite-300">Consultá la placa guardada, su situación registral, revisión técnica y estimaciones. La consulta puede consumir saldo, incluso si el proveedor no encuentra la placa.</p>
    <label className="block text-sm text-platinum">Clase de placa<select aria-label="Clase de placa" className="mt-2 block w-full rounded-lg border border-graphite-600 bg-carbon-900 p-3 text-platinum" value={plateClass} onChange={(e) => setPlateClass(e.target.value)}><option value="">Seleccioná una clase</option><option value="particular">Particular</option><option value="CL">Carga liviana</option><option value="MOT">Motocicleta</option></select></label>
    <Button type="button" onClick={() => void query()} isLoading={busy} disabled={!plate || !plateClass || busy || isDemo || loadingSaved}>{result ? 'Actualizar información' : 'Consultar información'}</Button>
    {loadingSaved && <p className="text-xs text-graphite-400" role="status">Cargando información guardada…</p>}
    {isDemo && <p className="text-xs text-warning">La consulta externa no está disponible en el modo demostración.</p>}
    {error && <p role="alert" className="text-sm text-error">{error}</p>}
    {result && data && <><p className="text-xs text-graphite-400">Información guardada · Fuente: Egobytes · Última consulta: {new Date(result.checkedAt).toLocaleString('es-CR')} · {result.completeness ?? 'Completitud no informada'}</p>
      {result.vinSaveStatus === 'SAVED' && <p role="status" className="text-sm text-brand">El VIN se guardó en la información del vehículo.</p>}
      {result.vinSaveStatus === 'INVALID' && <p role="status" className="text-sm text-warning">El VIN informado no tiene un formato válido y no se guardó.</p>}
      {result.vinSaveStatus === 'CONFLICT' && <p role="status" className="text-sm text-warning">No se pudo guardar el VIN porque hay un conflicto con el registro. Revisá los datos del vehículo.</p>}
      {result.vinSaveStatus === 'SAVE_FAILED' && <div className="space-y-2"><p role="status" className="text-sm text-warning">La información se conserva, pero no se pudo sincronizar el VIN con la ficha.</p><Button type="button" variant="secondary" onClick={() => void retryVin()} disabled={busy}>Reintentar guardar VIN</Button></div>}
      <div className="grid gap-3 md:grid-cols-2">
        <Section title="Vehículo" value={data.vehiculo} />
        <Section title="Motor" value={data.motor} />
        <section className="space-y-2 rounded-xl border border-graphite-700/70 bg-carbon-900/60 p-4"><h4 className="font-semibold text-platinum">Registro Nacional · Titulares informados</h4>{Array.isArray(data.propietarios) && data.propietarios.length ? data.propietarios.map((owner, i) => <Rows key={i} value={owner} />) : <p className="text-sm text-graphite-400">No disponible.</p>}</section>
        <Section title="Hacienda · Valor fiscal" description="Valor registrado informado a través de Egobytes." value={{ valor_hacienda: vehicle.valor_hacienda ?? null }} />
        <Section title="INS · Marchamo estimado" description="Cálculo referencial del proveedor; no confirma el monto ni el estado de pago en el INS." value={estimates.marchamo} />
        <Section title="DEKRA · Revisión técnica" description="Vencimiento informado por DEKRA a través de Egobytes." value={data.vencimiento_dekra} />
        <Section title="Registro Nacional · Gravámenes" value={data.gravamenes} />
        <Section title="Registro Nacional · Anotaciones" value={data.anotaciones} />
        <Section title="Registro Nacional · Levantamientos" value={data.levantamientos} />
        <Section title="Registro Nacional · Infracciones registrales" description="Información registral; no es una consulta de multas a COSEVI." value={data.infracciones} />
        <Section title="Traspaso estimado" description="Cálculo referencial de Egobytes." value={estimates.traspaso} />
        <section className="space-y-2 rounded-xl border border-graphite-700/70 bg-carbon-900/60 p-4"><h4 className="font-semibold text-platinum">COSEVI · Multas</h4><p className="text-sm text-graphite-400">La consulta de multas de COSEVI no está disponible en esta respuesta.</p><a className="text-xs font-semibold text-brand hover:underline" href="https://www.csv.go.cr/es/consulta-infracciones-publica" target="_blank" rel="noopener noreferrer">Consultar en COSEVI</a></section>
      </div>
      <p className="text-xs text-graphite-400">Datos referenciales, no una certificación. Los montos estimados no incluyen necesariamente multas ni recargos. “Sin confirmar” requiere verificación. Descargar el PDF no requiere una nueva consulta.</p><Button type="button" variant="secondary" onClick={() => void download()} isLoading={busy} disabled={busy}>Descargar reporte PDF</Button></>}
  </CardContent></Card>;
};
