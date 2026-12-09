import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { Dropdown } from '../ui/Dropdown';
import { BrandLogo } from './BrandLogo';

export interface NavbarProps {
  onOpenMobileMenu?: () => void;
  type: 'workshop' | 'owner';
}

export const Navbar: React.FC<NavbarProps> = ({ onOpenMobileMenu, type }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const accountPath = type === 'workshop' ? '/workshop/account' : '/owner/account';

  return (
    <header className="app-topbar h-[72px] border-b sticky top-0 z-20 px-4 sm:px-6 flex items-center justify-between backdrop-blur-xl">
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenMobileMenu}
          className="md:hidden text-graphite-400 hover:text-ink p-2 rounded-xl hover:bg-carbon-900 transition-colors"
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
        <Dropdown
          align="right"
          trigger={
            <button className="flex items-center gap-2 p-1.5 rounded-xl hover:bg-carbon-900 transition-colors" aria-label="Abrir opciones de cuenta">
              <span className="w-8 h-8 rounded-lg bg-primary-100 border border-primary-200 text-primary-700 font-bold flex items-center justify-center text-xs">
                {user?.name ? user.name.charAt(0).toUpperCase() : 'E'}
              </span>
            </button>
          }
          items={[
            { label: 'Mi cuenta', onClick: () => navigate(accountPath) },
            { label: 'Privacidad y datos', onClick: () => navigate(`${accountPath}/privacy`) },
            { label: 'Cerrar sesión', onClick: logout, danger: true },
          ]}
        />
      </div>
    </header>
  );
};
