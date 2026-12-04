import React from 'react';
import { Outlet, Link } from 'react-router-dom';
import { CheckCircle2, Shield, Wrench } from 'lucide-react';
import { BrandLogo } from '../components/layout/BrandLogo';

export const AuthLayout: React.FC = () => (
  <div className="min-h-screen bg-carbon text-ink lg:grid lg:grid-cols-2">
    <aside className="relative hidden overflow-hidden bg-surface-sidebar px-12 py-12 lg:flex lg:flex-col lg:justify-between">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_20%,rgba(135,149,111,.18),transparent_32%),linear-gradient(145deg,rgba(255,255,255,.04),transparent_45%)]" />
      <div className="relative"><BrandLogo tone="on-dark" /></div>
      <div className="relative max-w-lg">
        <p className="inline-flex rounded-full border border-primary-300/30 bg-primary/15 px-3 py-1.5 text-xs font-bold uppercase tracking-[.14em] text-primary-200">Gestión vehicular con contexto</p>
        <h2 className="mt-7 text-4xl font-extrabold leading-tight tracking-tight text-white">La información de tu vehículo, organizada para decidir mejor.</h2>
        <p className="mt-5 max-w-md text-base leading-7 text-white/65">Accedé a tus vehículos, servicios, expedientes y pasaportes digitales desde un espacio diseñado para trabajar con claridad.</p>
        <div className="mt-10 grid gap-4 border-t border-white/10 pt-6 sm:grid-cols-2">
          <div className="flex gap-3"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary-300" /><p className="text-sm leading-6 text-white/75"><strong className="block text-white">Historial organizado</strong>Registros disponibles en un solo lugar.</p></div>
          <div className="flex gap-3"><Wrench className="mt-0.5 h-5 w-5 shrink-0 text-primary-300" /><p className="text-sm leading-6 text-white/75"><strong className="block text-white">Operación conectada</strong>Propietarios y talleres con sus permisos.</p></div>
        </div>
      </div>
      <div className="relative flex items-center gap-2 border-t border-white/10 pt-6 text-xs text-white/45"><Shield className="h-4 w-4 text-primary-300" /> Conexión protegida ENGRAIN</div>
    </aside>
    <main className="flex min-h-screen items-center justify-center px-6 py-10 sm:px-12 lg:px-16">
      <div className="w-full max-w-md">
        <div className="mb-12 flex items-center justify-between lg:hidden"><BrandLogo /><Link to="/" className="text-sm font-semibold text-primary-700 hover:underline">Volver al inicio</Link></div>
        <Outlet />
      </div>
    </main>
  </div>
);
