import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card';
import { Select } from '../ui/Select';
import { diagnosticService } from '../../services/diagnosticService';
import { SimulatedScanner, type ScannerScenario, type ScannerSnapshot } from '../../services/scannerSimulator';
import { scannerCompatibility } from '../../services/scannerCompatibility';
import type { Vehicle } from '../../types/vehicle';

const options: Array<{ value: ScannerScenario; label: string }> = [
  { value: 'healthy', label: 'Lectura de ejemplo sin códigos' },
  { value: 'misfire', label: 'Ejemplo P0300' },
  { value: 'catalyst', label: 'Ejemplo P0420' },
  { value: 'cooling', label: 'Ejemplo P0128' },
  { value: 'empty', label: 'Respuesta vacía' },
  { value: 'unsupported', label: 'Sensor no compatible' },
  { value: 'connection_loss', label: 'Pérdida de conexión' }
];
type PersistableScenario = 'healthy' | 'misfire' | 'catalyst' | 'cooling';
const canPersist = (value: ScannerScenario): value is PersistableScenario => ['healthy', 'misfire', 'catalyst', 'cooling'].includes(value);

export const ScannerPanel: React.FC<{ vehicle?: Vehicle; demo: boolean; onSaved: () => Promise<void> }> = ({ vehicle, demo, onSaved }) => {
  const scanner = useRef(new SimulatedScanner());
  const requestKey = useRef('');
  const [connected, setConnected] = useState(false);
  const [scenario, setScenario] = useState<ScannerScenario>('misfire');
  const [snapshot, setSnapshot] = useState<ScannerSnapshot>();
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const compatibility = vehicle ? scannerCompatibility(vehicle.make ?? '') : undefined;

  useEffect(() => {
    scanner.current.disconnect();
    setConnected(false);
    setSnapshot(undefined);
    setSaved(false);
    requestKey.current = '';
    setMessage('');
  }, [vehicle?.id]);

  const connect = () => { scanner.current.connect(); setConnected(true); setMessage('Simulador listo. No hay un dispositivo físico conectado.'); };
  const disconnect = () => { scanner.current.disconnect(); setConnected(false); setMessage('Simulador desconectado.'); };
  const scan = () => {
    try {
      const result = scanner.current.read(scenario);
      requestKey.current = '';
      setSaved(false);
      setSnapshot(result);
      setConnected(scanner.current.isConnected);
      setMessage(result.status === 'INTERRUPTED' ? 'La conexión simulada se interrumpió; la sesión está incompleta.' : result.status === 'PARTIAL' ? 'La lectura simulada está incompleta.' : 'Lectura simulada lista para revisar.');
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : 'No se pudo simular la lectura.'); }
  };
  const save = async () => {
    if (!vehicle || !snapshot || snapshot.status !== 'COMPLETE' || !canPersist(scenario)) return;
    setSaving(true);
    try {
      if (!requestKey.current) requestKey.current = crypto.randomUUID();
      await diagnosticService.saveSimulation(vehicle.id, scenario, requestKey.current);
      setSaved(true);
      try {
        await onSaved();
        setMessage(demo ? 'El diagnóstico simulado se guardó solamente en este navegador.' : 'El servidor generó y guardó un diagnóstico simulado en el vehículo de demostración.');
      } catch {
        setMessage('El diagnóstico simulado se guardó, pero no se pudo actualizar el historial. Recarga la página.');
      }
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : 'No se pudo guardar la simulación.'); }
    finally { setSaving(false); }
  };

  return <Card><CardHeader><div><CardTitle>ENGRAIN Scanner</CardTitle><p className="mt-1 text-xs text-graphite-400">MODO DEMOSTRACIÓN — DATOS SIMULADOS</p></div></CardHeader>
    <CardContent className="space-y-4">
      <p className="text-sm text-graphite-400">Compatibilidad: no probada. La conexión Bluetooth y la lectura de un vehículo real aún no están disponibles. El simulador funciona en este navegador.</p>
      {vehicle && compatibility && <p className="text-xs text-graphite-400">{vehicle.year} {vehicle.make} {vehicle.model}: {compatibility.inInitialCatalog ? 'marca del catálogo inicial' : 'marca sin evaluación en el catálogo inicial'}. {compatibility.limitations}</p>}
      <Select label="Escenario de simulación" value={scenario} options={options} onChange={(event) => { setScenario(event.target.value as ScannerScenario); setSnapshot(undefined); setMessage(''); }} />
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" onClick={connected ? disconnect : connect}>{connected ? 'Desconectar simulador' : 'Conectar simulador'}</Button>
        <Button type="button" size="sm" variant="secondary" onClick={scan} disabled={!connected}>Iniciar lectura simulada</Button>
        {(demo || vehicle?.isSimulated) && snapshot?.status === 'COMPLETE' && canPersist(scenario) && <Button type="button" size="sm" variant="secondary" onClick={() => void save()} isLoading={saving} disabled={saved}>{saved ? 'Escenario guardado' : 'Guardar escenario simulado'}</Button>}
      </div>
      {message && <p role="status" className="text-sm text-graphite-300">{message}</p>}
      {snapshot && <div className="space-y-2 rounded-xl border border-graphite-700 p-4" aria-live="polite">
        <p className="text-xs font-semibold">{snapshot.status === 'INTERRUPTED' ? 'SESIÓN INTERRUMPIDA' : snapshot.status === 'PARTIAL' ? 'LECTURA INCOMPLETA' : 'LECTURA SIMULADA'}</p>
        <p className="text-xs text-graphite-400">{new Date(snapshot.capturedAt).toLocaleString('es-CR')} · Fuente: simulador</p>
        <h3 className="pt-2 text-sm font-bold">Sensores</h3>
        {snapshot.readings.map((item) => <p key={item.metric} className="text-sm">{item.label}: {item.status === 'UNSUPPORTED' ? 'No soportado en este escenario' : `${item.value} ${item.unit}`}</p>)}
        <h3 className="pt-2 text-sm font-bold">Códigos de falla</h3>
        <p className="text-sm">Códigos: {snapshot.dtcs.length ? snapshot.dtcs.join(', ') : 'No se recibió ninguno en esta simulación'}</p>
      </div>}
      <p className="text-xs text-graphite-400">{demo ? 'La demostración guarda datos simulados solo en este navegador.' : 'Solo se pueden guardar simulaciones en vehículos marcados de demostración.'} La lectura no certifica el estado mecánico ni confirma mantenimientos.</p>
      <div className="flex flex-wrap gap-4 text-xs font-semibold"><Link className="text-brand hover:underline" to="/owner/maintenance">Ver mantenimientos registrados</Link><Link className="text-brand hover:underline" to="/owner/ai-hub">Consultar intérprete DTC</Link></div>
    </CardContent>
  </Card>;
};
