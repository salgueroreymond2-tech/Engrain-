import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Wrench,
  Car,
  FileText,
  Calendar,
  Activity,
  Settings,
  Shield,
  Layers,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useAuth } from '../../hooks/useAuth';
import { Badge } from '../ui/Badge';
import { cn } from '../../lib/cn';
import { isExplicitDemoMode } from '../../lib/demo-mode';

export interface NavItem {
  label: string;
  path: string;
  icon: React.ReactNode;
  badge?: string;
}

export interface SidebarProps {
  type: 'workshop' | 'owner';
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  className?: string;
}

export const Sidebar: React.FC<SidebarProps> = ({
  type,
  isCollapsed = false,
  onToggleCollapse,
  className,
}) => {
  const { user, logout } = useAuth();
  const demoMode = isExplicitDemoMode();

  const workshopNav: NavItem[] = [
    { label: 'Visión General', path: '/workshop', icon: <Layers className="w-4 h-4" /> },
    { label: 'Vehículos en Taller', path: '/workshop/vehicles', icon: <Car className="w-4 h-4" /> },
    { label: 'Órdenes de Trabajo', path: '/workshop/work-orders', icon: <FileText className="w-4 h-4" /> },
    { label: 'Mantenimientos', path: '/workshop/maintenance', icon: <Calendar className="w-4 h-4" /> },
    { label: 'Diagnósticos OBD2', path: '/workshop/diagnostics', icon: <Activity className="w-4 h-4" /> },
    { label: 'Actividad IA', path: '/workshop/ai-hub', icon: <Sparkles className="w-4 h-4" /> },
    { label: 'Configuración Taller', path: '/workshop/settings', icon: <Settings className="w-4 h-4" /> },
    { label: 'Mi cuenta', path: '/workshop/account', icon: <Settings className="w-4 h-4" /> },
  ];

  const ownerNav: NavItem[] = [
    { label: 'Mi Cochera', path: '/owner', icon: <Layers className="w-4 h-4" /> },
    { label: 'Mis Vehículos', path: '/owner/garage', icon: <Car className="w-4 h-4" /> },
    { label: 'Mantenimientos', path: '/owner/maintenance', icon: <Wrench className="w-4 h-4" /> },
    { label: 'Diagnósticos OBD2', path: '/owner/diagnostics', icon: <Activity className="w-4 h-4" /> },
    { label: 'Pasaporte Digital', path: '/owner/passport', icon: <Shield className="w-4 h-4" /> },
    { label: 'Actividad IA', path: '/owner/ai-hub', icon: <Sparkles className="w-4 h-4" /> },
    { label: 'Mi cuenta', path: '/owner/account', icon: <Settings className="w-4 h-4" /> },
  ];

  const navItems = type === 'workshop' ? workshopNav : ownerNav;

  return (
    <aside
      className={cn(
        'app-sidebar hidden md:flex flex-col border-r border-white/10 h-screen sticky top-0 transition-all duration-300 z-30 select-none',
        isCollapsed ? 'w-20' : 'w-64',
        className
      )}
    >
      {/* Brand Header */}
      <div className="h-[72px] flex items-center justify-between px-4 border-b border-white/10">
        <BrandLogo tone="on-dark" collapsed={isCollapsed} to={type === 'workshop' ? '/workshop' : '/owner'} />
        {onToggleCollapse && (
          <button
            onClick={onToggleCollapse}
            className="text-white/55 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors"
            title={isCollapsed ? 'Expandir menú' : 'Colapsar menú'}
          >
            {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        )}
      </div>

      {/* Role / Module Tag */}
      {!isCollapsed && (
        <div className="px-4 py-3 bg-white/[.035] border-b border-white/10 flex items-center justify-between">
          <span className="text-[11px] font-mono tracking-wider uppercase text-white/50">
            {type === 'workshop' ? 'Módulo Taller' : 'Módulo Propietario'}
          </span>
          <Badge variant={type === 'workshop' ? 'warning' : 'success'} size="sm" dot>
            {type === 'workshop' ? 'WORKSHOP' : 'OWNER'}
          </Badge>
        </div>
      )}

      {/* Nav list */}
      <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
        {navItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === '/workshop' || item.path === '/owner'}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all duration-200 group relative',
                isActive
                  ? 'bg-white/10 text-white border border-white/10 shadow-sm'
                  : 'text-white/55 hover:text-white hover:bg-white/[.06]'
              )
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={cn(
                    'shrink-0 transition-colors',
                    isActive ? 'text-primary-300' : 'text-white/55 group-hover:text-white'
                  )}
                >
                  {item.icon}
                </span>
                {!isCollapsed && <span className="flex-1 truncate">{item.label}</span>}
                {!isCollapsed && item.badge && (
                  <Badge variant="outline" size="sm" className="text-[10px] py-0">
                    {item.badge}
                  </Badge>
                )}
                {isCollapsed && (
                  <span className="sr-only">{item.label}</span>
                )}
              </>
            )}
          </NavLink>
        ))}

      </nav>

      {/* User profile & Logout footer */}
      <div className="p-3 border-t border-white/10 bg-black/10">
        <div className={cn('flex items-center gap-3', isCollapsed ? 'justify-center' : 'justify-between')}>
          {!isCollapsed && (
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-white truncate">
                {user?.name || (demoMode ? 'Cuenta de demostración' : 'Cuenta Engrain')}
              </p>
              <p className="text-[10px] text-graphite-400 truncate">{user?.email || (demoMode ? 'Datos locales de demostración' : 'Sesión activa')}</p>
            </div>
          )}
          <button
            onClick={() => { void logout(); }}
            className="text-white/55 hover:text-red-300 p-2 rounded-lg hover:bg-white/[.06] transition-colors"
            title="Cerrar sesión"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
};
