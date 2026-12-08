import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { Activity, Building2, ClipboardList, FileBarChart2, Gauge, LogOut, ShieldCheck, Users, Workflow, Bot, Plug, FileText } from 'lucide-react';
import { BrandLogo } from '../../../components/layout/BrandLogo';
import { useAuth } from '../../../context/AuthContext';

const links = [
  { to: '/admin', label: 'Resumen', icon: Gauge, end: true },
  { to: '/admin/users', label: 'Usuarios', icon: Users },
  { to: '/admin/organizations', label: 'Talleres y organizaciones', icon: Building2 },
  { to: '/admin/agents', label: 'Agentes IA', icon: Bot },
  { to: '/admin/workflows', label: 'Automatizaciones', icon: Workflow },
  { to: '/admin/integrations', label: 'Integraciones', icon: Plug },
  { to: '/admin/governance', label: 'Gobernanza', icon: ShieldCheck },
  { to: '/admin/privacy', label: 'Solicitudes de privacidad', icon: FileText },
  { to: '/admin/audit', label: 'Bitácora', icon: ClipboardList },
  { to: '/admin/reports', label: 'Reportes', icon: FileBarChart2 },
];

export const AdminLayout: React.FC = () => {
  const { user, logout } = useAuth();

  if (user?.role !== 'SUPER_ADMIN') return <main className="grid min-h-screen place-items-center bg-carbon px-5 text-ink"><section className="max-w-md rounded-2xl border border-line bg-white p-7 text-center shadow-automotive"><ShieldCheck className="mx-auto h-9 w-9 text-primary" /><h1 className="mt-4 text-2xl font-bold">Acceso restringido</h1><p className="mt-2 text-sm text-muted">Este centro requiere una cuenta de administración de plataforma. Tu sesión no recibió ese permiso.</p></section></main>;

  return <div className="min-h-screen bg-carbon text-ink">
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-white/10 bg-surface-sidebar px-4 text-white sm:px-6">
      <BrandLogo tone="on-dark" to="/admin" />
      <div className="flex items-center gap-3"><span className="hidden text-right sm:block"><span className="block text-sm font-semibold">{user.name}</span><span className="text-xs text-white/60">Administrador de plataforma</span></span><button type="button" onClick={() => void logout()} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-white/15 px-3 text-xs font-semibold hover:bg-white/10" aria-label="Cerrar sesión"><LogOut className="h-4 w-4" /><span className="hidden sm:inline">Salir</span></button></div>
    </header>
    <div className="mx-auto flex max-w-[1600px]">
      <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-64 shrink-0 border-r border-line bg-white p-4 lg:block"><p className="px-3 pb-3 pt-2 text-[11px] font-bold uppercase tracking-[.16em] text-muted">Control ENGRAIN</p><nav className="space-y-1" aria-label="Navegación administrativa">{links.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} className={({ isActive }) => `flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors ${isActive ? 'bg-primary text-white' : 'text-ink hover:bg-primary-50 hover:text-primary-800'}`}><Icon className="h-4 w-4 shrink-0" />{label}</NavLink>)}</nav><div className="mt-7 rounded-xl border border-primary-100 bg-primary-50 p-3 text-xs leading-5 text-primary-900"><Activity className="mb-2 h-4 w-4" />Los estados del panel distinguen datos registrados de funciones aún no verificadas.</div></aside>
      <main className="min-w-0 flex-1 px-4 pb-10 pt-5 sm:px-6 lg:px-8">
        <nav className="mb-5 flex gap-2 overflow-x-auto pb-2 lg:hidden" aria-label="Secciones administrativas">{links.map(({ to, label, end }) => <NavLink key={to} to={to} end={end} className={({ isActive }) => `shrink-0 rounded-full border px-3 py-2 text-xs font-semibold ${isActive ? 'border-primary bg-primary text-white' : 'border-line bg-white text-ink'}`}>{label}</NavLink>)}</nav>
        <Outlet />
      </main>
    </div>
  </div>;
};
