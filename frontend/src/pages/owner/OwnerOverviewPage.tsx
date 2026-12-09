import React, { useEffect, useState } from 'react';
import { ContextualAgentPanel } from '../../components/ai/ContextualAgentPanel';
import { Link } from 'react-router-dom';
import { Car, ClipboardList, Gauge, Plus, ShieldCheck, Sparkles, Wrench } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card, CardContent, CardTitle } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { PageLoading } from '../../components/ui/Loading';
import { HistoryCoveragePanel } from '../../components/history-coverage/HistoryCoveragePanel';
import { vehicleService } from '../../services/vehicleService';
import { Vehicle } from '../../types/vehicle';
import { isExplicitDemoMode } from '../../lib/demo-mode';
import { VehiclePhoto } from '../../components/vehicles/VehiclePhoto';
import { MobileHome } from '../../components/mobile/MobileHome';

const quickActions = [
  { label: 'Ver historial', detail: 'Registros y diagnósticos', icon: ClipboardList, to: 'detail' },
  { label: 'Mantenimientos', detail: 'Servicios documentados', icon: Wrench, to: '/owner/maintenance' },
  { label: 'Pasaporte digital', detail: 'Controlá qué compartir', icon: ShieldCheck, to: '/owner/passport' },
] as const;

export const OwnerOverviewPage: React.FC = () => {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const isDemo = isExplicitDemoMode();

  useEffect(() => {
    let active = true;
    vehicleService.getVehicles().then((items) => { if (active) setVehicles(items); }).catch((cause: unknown) => {
      if (active) setLoadError(cause instanceof Error ? cause.message : 'No se pudieron consultar tus vehículos.');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const primaryVehicle = vehicles[0];
  const vehicleDetail = primaryVehicle ? `/owner/vehicles/${primaryVehicle.id}` : '/owner/garage';

  return (
    <>
    <div className="mb-6 hidden md:block"><PageHeader title="Mi espacio ENGRAIN" description="Una vista clara de lo que tenés registrado y lo que podés gestionar." actions={<Link to="/owner/garage"><Button size="sm" leftIcon={<Plus className="h-4 w-4" />}>Agregar vehículo</Button></Link>} /></div>
    {!loading && !loadError && <MobileHome type="owner" vehicles={vehicles} />}
    {!loading && !loadError && primaryVehicle && <div className="my-6"><ContextualAgentPanel module="garage" vehicleId={primaryVehicle.id} onMileageRecorded={async () => { setVehicles(await vehicleService.getVehicles()); }} /></div>}
    <div className="hidden space-y-6 md:block">
      {loading && <PageLoading message="Consultando tus vehículos…" />}
      {loadError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{loadError}</p>}
      {!loading && !loadError && !primaryVehicle && <Card className="py-10 text-center"><Car className="mx-auto h-9 w-9 text-primary-600" /><CardTitle className="mt-4">Tu garaje empieza aquí</CardTitle><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-graphite-400">Registrá el primer vehículo para organizar su información, sus servicios y las secciones que querás compartir.</p><Link to="/owner/garage" className="mt-6 inline-flex"><Button>Registrar vehículo</Button></Link></Card>}

      {!loading && primaryVehicle && <>
        <section className="grid gap-6 xl:grid-cols-[1.45fr_.8fr]">
          <Card className="overflow-hidden p-0">
            <div className="grid lg:grid-cols-[.95fr_1.05fr]">
              <VehiclePhoto vehicle={primaryVehicle} className="min-h-[250px] rounded-none lg:h-full" imageClassName="absolute inset-0 object-contain p-2" />
              <div className="p-6 sm:p-7">
                <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="eyebrow">Vehículo principal</p><h2 className="mt-2 text-2xl font-extrabold text-ink">{primaryVehicle.year} {primaryVehicle.make} {primaryVehicle.model}</h2><p className="mt-1 text-sm text-graphite-400">{primaryVehicle.exteriorColor || 'Color sin registrar'} · {primaryVehicle.plate || 'Placa sin registrar'}</p></div><Badge variant="success" size="sm" dot>En tu garaje</Badge></div>
                <div className="mt-7 grid grid-cols-2 gap-3"><div className="rounded-xl border border-line bg-carbon-800 p-3"><p className="data-label">Kilometraje</p><p className="mt-2 flex items-center gap-2 text-base font-extrabold"><Gauge className="h-4 w-4 text-primary-600" />{primaryVehicle.mileageKm.toLocaleString()} km</p></div><div className="rounded-xl border border-line bg-carbon-800 p-3"><p className="data-label">Origen</p><p className="mt-2 text-base font-extrabold">{primaryVehicle.dataSource === 'MANUAL' ? 'Declarado' : primaryVehicle.dataSource}</p></div></div>
                <div className="mt-6 flex flex-wrap gap-2"><Link to={vehicleDetail}><Button size="sm">Abrir expediente</Button></Link><Link to="/owner/passport"><Button size="sm" variant="outline">Ver pasaporte</Button></Link></div>
              </div>
            </div>
          </Card>

          <Card className="bg-primary-50/60">
            <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-white"><ShieldCheck className="h-5 w-5" /></span><div><CardTitle>Pasaporte digital</CardTitle><p className="mt-1 text-xs text-graphite-400">Tu acceso para compartir información.</p></div></div>
            <CardContent className="mt-7"><p className="text-sm leading-6 text-graphite-400">Elegí la visibilidad del pasaporte y generá un QR sólo cuando necesités compartir secciones autorizadas.</p><Link to="/owner/passport" className="block"><Button className="w-full" size="sm">Gestionar pasaporte</Button></Link></CardContent>
          </Card>
        </section>

        <section className="grid gap-6 lg:grid-cols-3">
          {quickActions.map(({ label, detail, icon: Icon, to }) => <Link key={label} to={to === 'detail' ? vehicleDetail : to} className="group"><Card variant="interactive" className="h-full"><div className="flex items-start justify-between"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary-600"><Icon className="h-5 w-5" /></span><span className="text-sm font-bold text-primary-600 opacity-0 transition-opacity group-hover:opacity-100">Abrir</span></div><h3 className="mt-6 text-base font-extrabold text-ink">{label}</h3><p className="mt-1 text-sm text-graphite-400">{detail}</p></Card></Link>)}
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <Card><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-carbon-800 text-primary-600"><Wrench className="h-5 w-5" /></span><div><CardTitle>Próximos mantenimientos</CardTitle><p className="mt-1 text-xs text-graphite-400">Según los registros disponibles.</p></div></div><div className="mt-6 rounded-xl border border-dashed border-graphite-600 bg-carbon-800 p-4 text-sm leading-6 text-graphite-400">Configurá los intervalos y sus fuentes para calcular próximos servicios. Las alertas disponibles aparecen en la asistencia preventiva de esta página.</div><Link to="/owner/maintenance" className="mt-4 inline-flex text-sm font-bold text-primary-700 hover:underline">Ir a mantenimientos</Link></Card>
          <Card><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-carbon-800 text-primary-600"><Sparkles className="h-5 w-5" /></span><div><CardTitle>Asistente ENGRAIN</CardTitle><p className="mt-1 text-xs text-graphite-400">Contexto para una revisión humana.</p></div></div><p className="mt-6 text-sm leading-6 text-graphite-400">Consultá los diagnósticos disponibles y sus alertas. El resultado es orientativo y no sustituye una evaluación profesional.</p><Link to="/owner/diagnostics" className="mt-4 inline-flex text-sm font-bold text-primary-700 hover:underline">Abrir ENGRAIN Scanner y diagnósticos</Link></Card>
        </section>
        <HistoryCoveragePanel vehicleId={primaryVehicle.id} allowManage={!isDemo} isDemo={isDemo} />
      </>}
    </div>
    {loading && <div className="md:hidden"><PageLoading message="Consultando tus vehículos…" /></div>}
    {loadError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 md:hidden">{loadError}</p>}
    </>
  );
};
