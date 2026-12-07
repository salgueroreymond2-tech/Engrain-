import React from 'react';
import { Outlet, Link } from 'react-router-dom';
import { BrandLogo } from '../components/layout/BrandLogo';

export const PublicLayout: React.FC = () => (
  <div className="min-h-screen bg-carbon text-ink">
    <header className="sticky top-0 z-30 border-b border-white/10 bg-surface-sidebar text-white shadow-sm">
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6 lg:px-10">
        <BrandLogo tone="on-dark" className="shrink-0" />
        <nav aria-label="Navegación principal" className="hidden items-center gap-7 text-sm font-semibold text-white/70 md:flex">
          <a href="/#como-funciona" className="transition-colors hover:text-white">Cómo funciona</a>
          <a href="/#pasaporte" className="transition-colors hover:text-white">Pasaporte digital</a>
          <Link to="/register?role=WORKSHOP_ADMIN" className="transition-colors hover:text-white">Para talleres</Link>
        </nav>
        <div className="flex shrink-0 items-center gap-1 sm:gap-3">
          <Link to="/login" className="hidden min-h-11 items-center px-2 text-xs font-semibold text-white/75 hover:text-white min-[360px]:inline-flex sm:px-3 sm:text-sm">Iniciar sesión</Link>
          <Link to="/register" className="inline-flex min-h-11 items-center rounded-xl bg-primary px-3 text-xs font-bold text-white transition-colors hover:bg-primary-600 sm:px-5 sm:text-sm">Crear cuenta</Link>
        </div>
      </div>
    </header>
    <main><Outlet /></main>
    <footer className="bg-surface-sidebar px-6 py-12 text-white lg:px-10">
      <div className="mx-auto flex max-w-7xl flex-col gap-8 border-t border-white/10 pt-10 md:flex-row md:items-end md:justify-between">
        <div><BrandLogo tone="on-dark" /><p className="mt-4 max-w-sm text-sm leading-6 text-white/60">Gestión vehicular con historial organizado, evidencia autorizada y decisiones más informadas.</p></div>
        <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm text-white/60"><Link to="/login" className="hover:text-white">Acceso propietarios</Link><Link to="/register?role=WORKSHOP_ADMIN" className="hover:text-white">Registro talleres</Link><Link to="/legal/privacy" className="hover:text-white">Política de privacidad</Link><Link to="/legal/terms" className="hover:text-white">Términos y condiciones</Link><a href="/#pasaporte" className="hover:text-white">Pasaporte digital</a></div>
        <p className="text-xs text-white/60">© {new Date().getFullYear()} ENGRAIN</p>
      </div>
    </footer>
  </div>
);
