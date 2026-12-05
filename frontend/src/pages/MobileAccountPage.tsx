import { BellOff, LogOut, Settings, ShieldCheck, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/Button';

export function MobileAccountPage() {
  const { user, isDemo, logout } = useAuth();
  return <div className="mx-auto max-w-2xl space-y-5">
    <div><p className="eyebrow">ENGRAIN · Mi cuenta</p><h1 className="mt-2 text-3xl font-extrabold">Perfil y configuración</h1></div>
    <section className="rounded-3xl border border-line bg-white p-5"><div className="flex items-center gap-3"><span className="rounded-2xl bg-primary-50 p-3 text-primary-700"><UserRound /></span><div><h2 className="font-bold">{user?.name ?? 'Usuario ENGRAIN'}</h2><p className="text-sm text-muted">{user?.email}</p></div></div><p className="mt-4 text-xs text-muted">{isDemo ? 'Cuenta de demostración' : `Rol: ${user?.role ?? 'Sin rol'}`}</p></section>
    <section className="rounded-3xl border border-line bg-white p-5"><h2 className="flex items-center gap-2 font-bold"><BellOff size={19}/> Notificaciones</h2><p className="mt-2 text-sm leading-6 text-muted">Las notificaciones aún no están disponibles en esta aplicación.</p></section>
    <Link to="privacy" className="flex items-center gap-3 rounded-3xl border border-line bg-white p-5 font-semibold text-ink hover:border-brand"><ShieldCheck size={19} className="text-brand"/> Privacidad y datos</Link>
    <section className="rounded-3xl border border-line bg-white p-5"><h2 className="flex items-center gap-2 font-bold"><Settings size={19}/> Configuración</h2><p className="mt-2 text-sm leading-6 text-muted">Las preferencias de accesibilidad están disponibles desde el botón de accesibilidad.</p><Button type="button" variant="outline" className="mt-4" onClick={() => void logout()} leftIcon={<LogOut size={16}/>}>Cerrar sesión</Button></section>
  </div>;
}
