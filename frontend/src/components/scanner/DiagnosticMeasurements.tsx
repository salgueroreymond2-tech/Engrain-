import React, { useState } from 'react';
import { Button } from '../ui/Button';
import { diagnosticService } from '../../services/diagnosticService';
import type { Diagnostic } from '../../types/diagnostic';

export const DiagnosticMeasurements: React.FC<{ diagnosticId: string }> = ({ diagnosticId }) => {
  const [scan, setScan] = useState<Diagnostic>();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const toggle = async () => {
    if (open) { setOpen(false); return; }
    setOpen(true);
    if (scan) return;
    setLoading(true); setError('');
    try { setScan(await diagnosticService.getDiagnostic(diagnosticId)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudieron consultar las mediciones.'); }
    finally { setLoading(false); }
  };

  return <div className="space-y-2">
    <Button type="button" variant="ghost" size="sm" onClick={() => void toggle()}>{open ? 'Ocultar mediciones' : 'Ver mediciones'}</Button>
    {open && <div className="space-y-2 rounded-lg border border-line p-3">
      {loading && <p className="text-xs text-graphite-400">Consultando mediciones...</p>}
      {error && <p role="alert" className="text-xs text-error">{error}</p>}
      {scan && <><p className="text-xs text-graphite-400">Origen: {scan.isSimulated ? 'SIMULADO' : scan.recordSource ?? scan.source}</p>
        {scan.measurements?.length ? scan.measurements.map((item, index) => <div key={`${item.metric}-${index}`} className="text-sm"><span>{item.label ?? item.metric}: {item.normalizedValue ?? item.rawValue ?? 'No disponible'} {item.unit ?? ''}</span>{item.capturedAt && <span className="ml-2 text-xs text-graphite-400">{new Date(item.capturedAt).toLocaleString('es-CR')}</span>}</div>) : <p className="text-xs text-graphite-400">Esta lectura no contiene mediciones registradas.</p>}</>}
    </div>}
  </div>;
};
