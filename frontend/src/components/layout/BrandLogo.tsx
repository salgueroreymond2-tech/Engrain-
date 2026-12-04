import React from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../../lib/cn';

export interface BrandLogoProps {
  className?: string;
  collapsed?: boolean;
  to?: string;
  tone?: 'auto' | 'on-dark';
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ className, collapsed = false, to = '/', tone = 'auto' }) => {
  const forceDarkSurface = tone === 'on-dark';
  return (
    <Link to={to} className={cn('inline-flex items-center gap-2.5 group select-none', className)}>
      {collapsed ? (
        <>
          <img src="/brandmark-dark.png" alt="ENGRAIN" className={cn(forceDarkSurface ? 'block' : 'logo-theme-dark', 'h-9 w-9 object-contain')} />
          <img src="/brandmark-light.png" alt="ENGRAIN" className={cn(forceDarkSurface ? 'hidden' : 'logo-theme-light hidden', 'h-9 w-9 object-contain')} />
        </>
      ) : (
        <>
          <img src="/logo-dark.png" alt="ENGRAIN" className={cn(forceDarkSurface ? 'block' : 'logo-theme-dark', 'h-9 w-auto object-contain')} />
          <img src="/logo-light.png" alt="ENGRAIN" className={cn(forceDarkSurface ? 'hidden' : 'logo-theme-light hidden', 'h-9 w-auto object-contain')} />
        </>
      )}
    </Link>
  );
};
