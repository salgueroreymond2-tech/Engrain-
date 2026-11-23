import React from 'react';
import { ArrowRight, Camera, CarFront, Check, CircleHelp, Gauge, Plus, ShieldCheck, Trash2, type LucideIcon } from 'lucide-react';
import { cn } from '../../lib/cn';

interface MaterialSymbolProps {
  name: string;
  className?: string;
  ariaLabel?: string;
}

const ICONS: Record<string, LucideIcon> = {
  add: Plus,
  arrow_forward: ArrowRight,
  check: Check,
  delete: Trash2,
  directions_car: CarFront,
  photo_camera: Camera,
  speed: Gauge,
  verified_user: ShieldCheck,
};

export const MaterialSymbol: React.FC<MaterialSymbolProps> = ({ name, className, ariaLabel }) => {
  const Icon = ICONS[name] || CircleHelp;

  return (
    <Icon
      className={cn('inline-block h-[1em] w-[1em] shrink-0 align-middle', className)}
      aria-hidden={ariaLabel ? undefined : true}
      aria-label={ariaLabel}
      role={ariaLabel ? 'img' : undefined}
    />
  );
};
