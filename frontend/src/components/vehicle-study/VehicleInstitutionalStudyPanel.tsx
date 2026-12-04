import React, { useEffect, useState } from 'react';
import { Building2, ExternalLink, FileSearch, Info, LoaderCircle } from 'lucide-react';
import { ApiError } from '../../lib/api-client';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card';
import { VehicleStudy, VehicleStudySection } from '../../services/vehicleStudyService';
import { vehicleStudyService } from '../../services/vehicleStudyService';

interface Props {
  vehicleId: string;
  plate?: string | null;
  isDemo: boolean;
}

const institutions = [
  { name: 'Hacienda', key: 'TAX', url: 'https://serviciosnet.hacienda.go.cr/AutoGestion/', detail: 'Valor fiscal y datos tributarios disponibles en su portal.' },
  { name: 'INS · Instituto Nacional de Seguros', key: 'MARCHAMO', url: 'https://marchamo.ins-cr.com/marchamo/inicio.aspx', detail: 'Consulta del marchamo y seguro obligatorio.' },
  { name: 'DEKRA', key: 'INSPECTION', url: 'https://www.dekra.cr/es/inspeccion-vehicular/', detail: 'Consulta y documentación de inspecciones técnicas.' },
  { name: 'COSEVI', key: 'INFRACTIONS', url: 'https://www.csv.go.cr/web/guest/consulta-infracciones-publica', detail: 'Portal oficial de consulta de infracciones.' },
] as const;

const statusLabel = (section?: VehicleStudySection, study?: VehicleStudy | null): string => {
  if (!study) return 'Aún no consultado en Engrain';
  if (study.isSimulated || section?.isSimulated || section?.observations?.some((item) => item.isSimulated)) return 'Demostración simulada';
  const availability = section?.observations?.map((item) => item.availability) ?? [];
  if (availability.includes('DOCUMENT_METADATA_AVAILABLE')) return 'Documento registrado';
  if (availability.includes('MANUAL_REQUIRED') || section?.status === 'MANUAL_REQUIRED') return 'Consulta manual pendiente';
  if (availability.includes('COMPLETED') || section?.status === 'AVAILABLE') return 'Información documentada';
  if (section?.status === 'SOURCE_UNAVAILABLE') return 'Fuente no disponible';
  if (section?.status === 'NO_ENGRAIN_DATA' || !section) return 'Sin datos registrados';
  if (section?.status === 'PARTIAL') return 'Información parcial';
  return section?.status.replaceAll('_', ' ').toLowerCase() ?? 'Estado no disponible';
};

const storedStudyKey = (vehicleId: string) => `engrain_vehicle_study_${vehicleId}`;

export const VehicleInstitutionalStudyPanel: React.FC<Props> = ({ vehicleId, plate, isDemo }) => {
  const [study, setStudy] = useState<VehicleStudy | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isDemo) return;
    const studyId = localStorage.getItem(storedStudyKey(vehicleId));
    if (!studyId) return;
    let active = true;
    setIsLoading(true);
    vehicleStudyService.get(studyId)
      .then((result) => { if (active) setStudy(result); })
      .catch((cause: unknown) => {
        if (!active) return;
        if (cause instanceof ApiError && cause.statusCode === 404) localStorage.removeItem(storedStudyKey(vehicleId));
        else setError(cause instanceof Error ? cause.message : 'No se pudo recuperar el estudio guardado.');
      })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, [isDemo, vehicleId]);

  const createStudy = async () => {
    if (!plate || isDemo) return;
    setError('');
    setIsLoading(true);
    try {
      const result = await vehicleStudyService.create(plate);
      setStudy(result);
      localStorage.setItem(storedStudyKey(vehicleId), result.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo consultar el estado de las fuentes.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="rounded-xl border border-brand/20 bg-brand/10 p-2 text-brand"><Building2 className="h-5 w-5" /></div>
          <div>
            <CardTitle>Historial de instituciones</CardTitle>
            <p className="mt-1 text-xs text-graphite-400">Hacienda, INS, DEKRA y COSEVI · consulta y procedencia</p>
          </div>
        </div>
        {study && <Badge variant={study.isSimulated ? 'warning' : 'info'} size="sm">{study.isSimulated ? 'SIMULADO' : 'ESTUDIO MANUAL'}</Badge>}
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {institutions.map((institution) => {
            const section = study?.sections.find((item) => item.key === institution.key);
            return (
              <div key={institution.key} className="rounded-xl border border-graphite-700/70 bg-carbon-900/60 p-4">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="font-semibold text-platinum">{institution.name}</h4>
                  <Badge variant={section?.isSimulated ? 'warning' : section?.status === 'AVAILABLE' ? 'success' : 'outline'} size="sm">
                    {statusLabel(section, study)}
                  </Badge>
                </div>
                <p className="mt-2 min-h-10 text-xs leading-relaxed text-graphite-400">{institution.detail}</p>
                <a className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:underline" href={institution.url} target="_blank" rel="noopener noreferrer">
                  Abrir portal oficial <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            );
          })}
        </div>

        <div className="flex flex-col gap-3 rounded-xl border border-info/20 bg-info/5 p-3 text-xs text-graphite-300 sm:flex-row sm:items-start">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-info" />
          <p>Engrain no consulta directamente estas instituciones por placa. Un estado pendiente o sin datos no significa que el vehículo esté libre de multas, pagos pendientes o defectos. Usa el portal oficial y conserva el comprobante para documentarlo.</p>
        </div>

        {isDemo ? (
          <div className="flex items-start gap-2 rounded-lg border border-warning/20 bg-warning/5 p-3 text-xs text-warning">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <p>Sesión de demostración: los enlaces abren los portales reales, pero Engrain no consultó ni guardó información institucional para este vehículo de ejemplo.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2 text-xs text-graphite-400">
              <FileSearch className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
              <p>{study ? `Estado registrado en Engrain: ${study.status.toLowerCase()}. Las fuentes oficiales requieren consulta manual.` : 'Crea un estudio para registrar el estado disponible en Engrain y las consultas manuales pendientes.'}</p>
            </div>
            <Button type="button" size="sm" variant="secondary" onClick={() => void createStudy()} disabled={!plate || isLoading} isLoading={isLoading} leftIcon={!isLoading ? <FileSearch className="h-4 w-4" /> : undefined}>
              {study ? 'Crear nuevo estudio' : 'Consultar en Engrain'}
            </Button>
          </div>
        )}
        {!plate && <p className="text-xs text-warning">Agrega la placa al expediente para crear un estudio vehicular.</p>}
        {isLoading && <p className="flex items-center gap-2 text-xs text-graphite-400"><LoaderCircle className="h-3.5 w-3.5 animate-spin" /> Consultando estado guardado en Engrain…</p>}
        {error && <p role="alert" className="rounded-lg border border-error/30 bg-error/10 p-3 text-xs text-error">No se completó la consulta: {error}</p>}
      </CardContent>
    </Card>
  );
};
