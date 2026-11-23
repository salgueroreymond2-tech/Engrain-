import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, ArrowRight, Car, Clock3, ExternalLink, Gauge, Plus, ShieldCheck, Wrench } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { PageLoading } from '../../components/ui/Loading';
import { HistoryCoveragePanel } from '../../components/history-coverage/HistoryCoveragePanel';
import { vehicleService } from '../../services/vehicleService';
import { Vehicle } from '../../types/vehicle';
import { isExplicitDemoMode } from '../../lib/demo-mode';
import { VehiclePhoto } from '../../components/vehicles/VehiclePhoto';

export const OwnerOverviewPage: React.FC = () => {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const isDemo = isExplicitDemoMode();

  useEffect(() => {
    let active = true;
    vehicleService.getVehicles().then((items) => {
      if (active) setVehicles(items);
    }).catch((cause: unknown) => {
      if (active) setLoadError(cause instanceof Error ? cause.message : 'No se pudieron consultar tus vehículos.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  const primaryVehicle = vehicles[0];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mi Cochera Digital"
        description="Consulta tus vehículos, servicios y la información disponible en su historial."
        actions={<Link to="/owner/garage"><Button size="sm" variant="primary" leftIcon={<Plus className="h-3.5 w-3.5" />}>Agregar vehículo</Button></Link>}
      />

      {loading && <PageLoading message="Consultando tus vehículos…" />}
      {loadError && <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">{loadError}</p>}
      {!loading && !loadError && !primaryVehicle && <Card><p className="text-sm text-graphite-300">Todavía no hay vehículos vinculados a tu cuenta.</p></Card>}

      {!loading && primaryVehicle && <>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card className="border-brand/30 lg:col-span-2">
            <VehiclePhoto vehicle={primaryVehicle} className="mx-4 mt-4 h-64 sm:h-72" imageClassName="object-center" />
            <CardHeader>
              <div>
                <div className="flex items-center gap-2.5">
                  <CardTitle className="text-xl text-white">{primaryVehicle.year} {primaryVehicle.make} {primaryVehicle.model}</CardTitle>
                  <Badge variant="info" size="sm">VEHÍCULO</Badge>
                </div>
                <p className="mt-1 font-mono text-xs font-bold text-brand">PLACA: {primaryVehicle.plate || 'No indicada'} · {primaryVehicle.exteriorColor || 'Color no indicado'}</p>
              </div>
              <Link to={`/owner/vehicles/${primaryVehicle.id}`}><Button variant="ghost" size="sm" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>Ver expediente</Button></Link>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-graphite-700/60 bg-carbon p-3">
                  <span className="font-mono text-[10px] uppercase text-graphite-400">Kilometraje registrado</span>
                  <p className="mt-1 flex items-center gap-1.5 text-base font-bold text-platinum"><Gauge className="h-4 w-4 text-brand" />{primaryVehicle.mileageKm.toLocaleString()} km</p>
                </div>
                <div className="rounded-xl border border-graphite-700/60 bg-carbon p-3">
                  <span className="font-mono text-[10px] uppercase text-graphite-400">Origen del registro</span>
                  <p className="mt-1 text-base font-bold text-platinum">{primaryVehicle.dataSource === 'MANUAL' ? 'Declarado' : primaryVehicle.dataSource}</p>
                </div>
                <div className="col-span-2 rounded-xl border border-graphite-700/60 bg-carbon p-3 sm:col-span-1">
                  <span className="font-mono text-[10px] uppercase text-graphite-400">Pasaporte digital</span>
                  <Link to="/owner/passport" className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-brand hover:underline">Administrar enlaces <ExternalLink className="h-3 w-3" /></Link>
                </div>
              </div>
              <Link to="/owner/garage" className="inline-flex items-center gap-2 text-xs font-semibold text-brand"><Car className="h-4 w-4" />Ver todos los vehículos</Link>
              <div className="grid grid-cols-2 gap-2 border-t border-graphite-700/60 pt-4 sm:grid-cols-4">
                <Link to={`/owner/vehicles/${primaryVehicle.id}`} className="flex min-h-20 flex-col justify-center gap-2 rounded-xl border border-graphite-700/60 bg-carbon-900 px-3 py-3 text-xs font-semibold text-graphite-300 transition-colors hover:border-primary/50 hover:text-platinum"><Clock3 className="h-4 w-4 text-primary" />Ver historial</Link>
                <Link to="/owner/maintenance" className="flex min-h-20 flex-col justify-center gap-2 rounded-xl border border-graphite-700/60 bg-carbon-900 px-3 py-3 text-xs font-semibold text-graphite-300 transition-colors hover:border-primary/50 hover:text-platinum"><Wrench className="h-4 w-4 text-primary" />Mantenimientos</Link>
                <Link to="/owner/diagnostics" className="flex min-h-20 flex-col justify-center gap-2 rounded-xl border border-graphite-700/60 bg-carbon-900 px-3 py-3 text-xs font-semibold text-graphite-300 transition-colors hover:border-primary/50 hover:text-platinum"><Activity className="h-4 w-4 text-primary" />Revisar diagnóstico</Link>
                <Link to="/owner/passport" className="flex min-h-20 flex-col justify-center gap-2 rounded-xl border border-graphite-700/60 bg-carbon-900 px-3 py-3 text-xs font-semibold text-graphite-300 transition-colors hover:border-primary/50 hover:text-platinum"><ShieldCheck className="h-4 w-4 text-primary" />Pasaporte digital</Link>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-carbon via-graphite-800 to-carbon">
            <CardHeader>
              <div className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-brand" /><CardTitle className="text-base text-white">Pasaporte compartible</CardTitle></div>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <p className="leading-relaxed text-graphite-300">El propietario puede compartir secciones seleccionadas mediante un enlace con expiración y revocación.</p>
              <Link to="/owner/passport" className="block w-full"><Button size="sm" variant="primary" className="w-full text-xs">Gestionar pasaporte</Button></Link>
            </CardContent>
          </Card>
        </div>
        <HistoryCoveragePanel vehicleId={primaryVehicle.id} allowManage={!isDemo} isDemo={isDemo} />
      </>}
    </div>
  );
};
