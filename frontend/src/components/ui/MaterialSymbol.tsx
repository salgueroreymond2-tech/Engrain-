import React from 'react';
import { cn } from '../../lib/cn';

interface MaterialSymbolProps {
  name: string;
  className?: string;
  ariaLabel?: string;
}

export const MaterialSymbol: React.FC<MaterialSymbolProps> = ({ name, className, ariaLabel }) => (
  <span className={cn('material-symbols-outlined select-none', className)} aria-hidden={ariaLabel ? undefined : true} aria-label={ariaLabel} role={ariaLabel ? 'img' : undefined}>{name}</span>
);
