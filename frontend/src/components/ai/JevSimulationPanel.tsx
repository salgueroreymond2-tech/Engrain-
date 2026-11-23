import React, { useState } from 'react';
import { AlertTriangle, Bot, Info, Play } from 'lucide-react';
import { vehicleTriageService, VehicleTriageEvaluation } from '../../services/vehicleTriageService';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card';

interface Props { isDemo: boolean; }

const sampleDescription = 'Cambio de aceite y filtros programado según el intervalo de servicio.';
const sampleAction = 'Programa una revisión preventiva con un taller autorizado y conserva su documentación.';

export const JevSimulationPanel: React.FC<Props> = ({ isDemo }) => {
  const [description, setDescription] = useState(sampleDescription);
  const [result, setResult] = useState<VehicleTriageEvaluation | null>(null);
  const [showLocalSample, setShowLocalSample] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState('');

  const runSimulation = async () => {
    setError('');
    setShowLocalSample(false);
    setResult(null);
    if (isDemo) {
      setShowLocalSample(true);
      return;
    }

    setIsRunning(true);
    try {
      const evaluation = await vehicleTriageService.simulate({ description, vehicleType: 'Automóvil liviano' });
      if (evaluation.execution.mode !== 'demo' || evaluation.execution.provider !== 'local-rules') {
        setError('El backend no confirmó el motor local de demostración; no se mostrará como una simulación completada.');
        return;
      }
      setResult(evaluation);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo completar la simulación. Revisa que el backend y Supabase estén disponibles.');
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <Card variant="accent">
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="rounded-xl border border-brand/25 bg-brand/10 p-2 text-brand"><Bot className="h-5 w-5" /></div>
          <div>
            <CardTitle>Jev · simulación local</CardTitle>
            <p className="mt-1 text-xs text-graphite-400">Triage automotriz con reglas locales, sin API de pago</p>
          </div>
        </div>
        <Badge variant="warning" size="sm">NO ES IA REMOTA</Badge>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex items-start gap-2 rounded-lg border border-info/20 bg-info/5 p-3 text-xs text-graphite-300">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-info" />
          <p>La simulación usa el clasificador determinista local. No envía datos a Jev ni a otro proveedor, no certifica reparaciones y siempre requiere revisión humana.</p>
        </div>

        {isDemo ? (
          <div className="space-y-3">
            <p className="text-xs text-graphite-300">La sesión Demo no tiene token de backend. Puedes mostrar un ejemplo de pantalla; esta muestra no ejecuta el servicio ni se guarda.</p>
            <Button type="button" onClick={() => { setError(''); setResult(null); setShowLocalSample(true); }} leftIcon={<Play className="h-4 w-4" />}>Mostrar ejemplo ilustrativo</Button>
          </div>
        ) : (
          <div className="space-y-3">
            <label className="block text-xs font-semibold text-graphite-300" htmlFor="jev-simulation-description">Caso ficticio para clasificar</label>
            <textarea id="jev-simulation-description" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={4000} rows={3} className="w-full resize-y rounded-xl border border-graphite-600 bg-carbon-900 px-3 py-2.5 text-sm text-platinum outline-none focus:border-brand focus:ring-2 focus:ring-brand/20" />
            <Button type="button" onClick={() => void runSimulation()} disabled={description.trim().length < 3 || isRunning} isLoading={isRunning} leftIcon={!isRunning ? <Play className="h-4 w-4" /> : undefined}>
              Ejecutar simulación local
            </Button>
            <p className="text-[11px] text-graphite-500">La solicitud se marca como SIMULADOR y no se asocia a la placa ni al VIN del vehículo.</p>
          </div>
        )}

        {error && <p role="alert" className="rounded-lg border border-error/30 bg-error/10 p-3 text-xs text-error">La simulación no se completó: {error}</p>}

        {showLocalSample && <div className="space-y-3 rounded-xl border border-warning/25 bg-warning/5 p-4" aria-live="polite">
          <div className="flex flex-wrap items-center gap-2"><Badge variant="warning">MUESTRA ILUSTRATIVA</Badge><span className="text-xs text-graphite-400">Sin llamada al backend</span></div>
          <div><p className="text-xs text-graphite-400">Caso de ejemplo</p><p className="mt-1 text-sm text-platinum">{sampleDescription}</p></div>
          <p className="text-sm font-semibold text-platinum">Clasificación ilustrativa: mantenimiento preventivo</p>
          <p className="text-xs text-graphite-300">Acción de ejemplo: {sampleAction}</p>
          <p className="text-[11px] text-warning">Este ejemplo no es una evaluación real de Jev, no consulta el vehículo y no se guarda.</p>
        </div>}

        {result && <div className="space-y-3 rounded-xl border border-brand/25 bg-carbon-900/70 p-4" aria-live="polite">
          <div className="flex flex-wrap items-center gap-2"><Badge variant="success">REGLAS LOCALES</Badge><Badge variant="warning">SIMULADO</Badge><span className="text-[11px] text-graphite-400">ID auditado: {result.audit.evaluationId}</span></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><p className="text-[11px] uppercase tracking-wide text-graphite-500">Clasificación</p><p className="mt-1 font-semibold text-platinum">{result.evaluation.tipoMantenimiento.replaceAll('_', ' ')}</p></div>
            <div><p className="text-[11px] uppercase tracking-wide text-graphite-500">Prioridad</p><p className="mt-1 font-semibold text-platinum">{result.evaluation.nivelUrgencia?.replaceAll('_', ' ') ?? 'Información insuficiente'}</p></div>
          </div>
          {result.policies.recommendedAction && <p className="text-sm text-graphite-200">{result.policies.recommendedAction}</p>}
          <p className="flex items-start gap-2 text-xs text-warning"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />Revisión humana obligatoria. Esta clasificación no es un diagnóstico ni una certificación mecánica.</p>
        </div>}
      </CardContent>
    </Card>
  );
};
