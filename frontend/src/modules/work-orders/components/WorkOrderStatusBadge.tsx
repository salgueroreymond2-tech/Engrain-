import React from 'react';
import { Badge } from '../../../components/ui/Badge';
import type { WorkOrderStatus } from '../../../types/workshop';

const statusPresentation: Record<WorkOrderStatus, { label: string; variant: 'warning' | 'success' | 'info' | 'outline' | 'danger'; dot?: boolean }> = {
  IN_PROGRESS: { label: 'EN CURSO', variant: 'warning', dot: true },
  COMPLETED: { label: 'COMPLETADA', variant: 'success', dot: true },
  SCHEDULED: { label: 'PROGRAMADA', variant: 'info', dot: true },
  DRAFT: { label: 'BORRADOR', variant: 'outline' },
  CANCELLED: { label: 'CANCELADA', variant: 'danger' },
};

export const WorkOrderStatusBadge: React.FC<{ status: WorkOrderStatus }> = ({ status }) => {
  const presentation = statusPresentation[status];
  return <Badge variant={presentation.variant} size="sm" dot={presentation.dot}>{presentation.label}</Badge>;
};
