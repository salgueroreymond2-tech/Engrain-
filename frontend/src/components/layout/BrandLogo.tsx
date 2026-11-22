import React from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../../lib/cn';

export interface BrandLogoProps {
  className?: string;
  collapsed?: boolean;
  to?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ className, collapsed = false, to = '/' }) => {
  return (
    <Link to={to} className={cn('inline-flex items-center gap-2.5 group select-none', className)}>
      {/* Logo image */}
      <img src="/logo.png" alt="ENGRAIN" className="h-9 w-auto" />
    </Link>
  );
};
