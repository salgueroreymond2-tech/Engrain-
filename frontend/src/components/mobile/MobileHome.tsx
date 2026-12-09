import { Activity, ArrowRight, CarFront, ClipboardList, ShieldCheck, Sparkles, Wrench } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Vehicle } from '../../types/vehicle';
import type { WorkOrder } from '../../types/workshop';
import { VehiclePhoto } from '../vehicles/VehiclePhoto';

const links = {
  owner: [
    { label: 'Scanner', detail: 'Lecturas y códigos', to: '/owner/diagnostics', icon: Activity },
    { label: 'Mantenimientos', detail: 'Servicios registrados', to: '/owner/maintenance', icon: Wrench },
    { label: 'Pasaporte', detail: 'Información compartida', to: '/owner/passport', icon: ShieldCheck },
    { label: 'Asistencia', detail: 'Análisis de tu vehículo', to: '/owner/ai-hub', icon: Sparkles },
  ],
  workshop: [
    { label: 'Órdenes', detail: 'Trabajo registrado', to: '/workshop/work-orders', icon: ClipboardList },
    { label: 'Diagnósticos', detail: 'Informes compartidos', to: '/workshop/diagnostics', icon: Activity },
    { label: 'Vehículos', detail: 'Accesos autorizados', to: '/workshop/vehicles', icon: CarFront },
    { label: 'Mantenimientos', detail: 'Servicios registrados', to: '/workshop/maintenance', icon: Wrench },
  ],
} as const;

export function MobileHome({ type, vehicles, orders = [] }: { type: 'owner' | 'workshop'; vehicles: Vehicle[]; orders?: WorkOrder[] }) {
  const vehicle = vehicles[0];
  return <div className="space-y-6 md:hidden">
    <header><p className="eyebrow">ENGRAIN · {type === 'owner' ? 'Mi espacio' : 'Mi taller'}</p><h1 className="mt-2 text-3xl font-extrabold text-ink">{type === 'owner' ? 'Tu vehículo, en orden.' : 'Tu taller, a mano.'}</h1><p className="mt-2 text-sm leading-6 text-muted">{type === 'owner' ? 'Todo lo que necesitás para consultar y compartir su historia.' : 'Consultá órdenes, vehículos autorizados e informes compartidos.'}</p></header>
    {type === 'owner' ? <section aria-label="Vehículo principal" className="overflow-hidden rounded-3xl border border-line bg-white shadow-automotive">
      {vehicle ? <><VehiclePhoto vehicle={vehicle} className="h-48 rounded-none" imageClassName="object-contain p-2"/><div className="p-5"><p className="eyebrow">Mi garaje</p><h2 className="mt-1 text-xl font-extrabold">{vehicle.year} {vehicle.make} {vehicle.model}</h2><p className="mt-1 text-sm text-muted">{vehicle.plate || 'Placa sin registrar'}</p><Link to={`/owner/vehicles/${vehicle.id}`} className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-primary-700">Ver vehículo <ArrowRight size={16}/></Link></div></> : <div className="p-5"><h2 className="font-bold">Tu garaje comienza aquí</h2><p className="mt-2 text-sm text-muted">Registrá un vehículo para consultar su información.</p><Link to="/owner/garage" className="mt-4 inline-flex text-sm font-bold text-primary-700">Ir a mi garaje →</Link></div>}
    </section> : <section className="grid grid-cols-2 gap-3" aria-label="Resumen de taller"><div className="rounded-2xl border border-line bg-white p-4"><p className="text-sm text-muted">Órdenes registradas</p><p className="mt-2 text-3xl font-extrabold">{orders.length}</p></div><div className="rounded-2xl border border-line bg-white p-4"><p className="text-sm text-muted">Vehículos autorizados</p><p className="mt-2 text-3xl font-extrabold">{vehicles.length}</p></div></section>}
    <section><div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-extrabold">Accesos rápidos</h2><span className="text-xs text-muted">Tu espacio ENGRAIN</span></div><div className="grid grid-cols-2 gap-3">{links[type].map(({ label, detail, to, icon: Icon }) => <Link key={to} to={to} className="rounded-2xl border border-line bg-white p-4 shadow-sm"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary-700"><Icon size={20}/></span><span className="mt-4 block font-bold">{label}</span><span className="mt-1 block text-xs leading-5 text-muted">{detail}</span></Link>)}</div></section>
    {type === 'workshop' && <p className="text-xs leading-5 text-muted">Las citas y notificaciones aún no están disponibles.</p>}
  </div>;
}
