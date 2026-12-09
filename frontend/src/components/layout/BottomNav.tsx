import { Activity, CarFront, ClipboardList, Home, Menu, Sparkles } from 'lucide-react';
import { NavLink } from 'react-router-dom';

export function BottomNav({ type, onMore }: { type: 'owner' | 'workshop'; onMore: () => void }) {
  const items = type === 'owner'
    ? [{ label: 'Inicio', path: '/owner', icon: Home }, { label: 'Garaje', path: '/owner/garage', icon: CarFront }, { label: 'Scanner', path: '/owner/diagnostics', icon: Activity }, { label: 'Asistencia', path: '/owner/ai-hub', icon: Sparkles }]
    : [{ label: 'Inicio', path: '/workshop', icon: Home }, { label: 'Órdenes', path: '/workshop/work-orders', icon: ClipboardList }, { label: 'Informes', path: '/workshop/diagnostics', icon: Activity }, { label: 'Vehículos', path: '/workshop/vehicles', icon: CarFront }];
  return <nav aria-label="Navegación principal móvil" className="mobile-bottom-nav md:hidden">
    {items.map(({ label, path, icon: Icon }) => <NavLink key={path} to={path} end={path === '/owner' || path === '/workshop'} className={({ isActive }) => `mobile-bottom-item ${isActive ? 'mobile-bottom-active' : ''}`}><Icon size={20} aria-hidden="true"/><span>{label}</span></NavLink>)}
    <button type="button" className="mobile-bottom-item" onClick={onMore}><Menu size={20} aria-hidden="true"/><span>Más</span></button>
  </nav>;
}
