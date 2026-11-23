import React from 'react';
import { Layers, Menu } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { isExplicitDemoMode } from '../../lib/demo-mode';
import { useAuth } from '../../hooks/useAuth';
import { Dropdown } from '../ui/Dropdown';
import { BrandLogo } from './BrandLogo';

export interface NavbarProps {
  onOpenMobileMenu?: () => void;
  type: 'workshop' | 'owner';
}

export const Navbar: React.FC<NavbarProps> = ({ onOpenMobileMenu, type }) => {
  const { user, logout, switchDemoRole } = useAuth();
  const navigate = useNavigate();
  const demoMode = isExplicitDemoMode();

  const handleRoleToggle = () => {
    if (!demoMode) return;
    if (type === 'workshop') {
      switchDemoRole('OWNER');
      navigate('/owner');
    } else {
      switchDemoRole('WORKSHOP_ADMIN');
      navigate('/workshop');
    }
  };

  return (
    <header className="h-16 bg-carbon-900 border-b border-graphite-700/60 sticky top-0 z-20 px-4 sm:px-6 flex items-center justify-between">
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenMobileMenu}
          className="md:hidden text-graphite-400 hover:text-platinum p-2 rounded-xl hover:bg-graphite-800 transition-colors"
          aria-label="Abrir menú de navegación"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="md:hidden"><BrandLogo collapsed /></div>
        <div className="hidden sm:flex items-center gap-2">
          <span className="text-xs font-semibold text-graphite-400 uppercase tracking-wider">
            {type === 'workshop' ? 'Plataforma Taller' : 'Portal Propietario'}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-4">
        {demoMode && (
          <button
            onClick={handleRoleToggle}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-graphite-800 border border-graphite-600/60 text-graphite-300 hover:text-primary hover:border-primary/40 transition-all"
            title="Alternar entre las vistas de demostración"
          >
            <Layers className="w-3.5 h-3.5 text-primary" />
            <span>Ir a {type === 'workshop' ? 'Propietario' : 'Taller'}</span>
          </button>
        )}
        <Dropdown
          align="right"
          trigger={
            <button className="flex items-center gap-2 p-1.5 rounded-xl hover:bg-graphite-800 transition-colors" aria-label="Abrir opciones de cuenta">
              <span className="w-8 h-8 rounded-lg bg-graphite-800 border border-graphite-600 text-primary font-bold flex items-center justify-center text-xs">
                {user?.name ? user.name.charAt(0).toUpperCase() : 'E'}
              </span>
            </button>
          }
          items={[
            ...(demoMode ? [{
              label: `Cambiar a ${type === 'workshop' ? 'Propietario' : 'Taller'}`,
              onClick: handleRoleToggle,
              icon: <Layers className="w-3.5 h-3.5" />,
            }] : []),
            { label: 'Cerrar sesión', onClick: logout, danger: true },
          ]}
        />
      </div>
    </header>
  );
};
