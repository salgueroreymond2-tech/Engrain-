import React, { useMemo, useState } from 'react';
import { ChevronRight, Clock, Search } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/Card';
import { Input } from '../../../components/ui/Input';
import { PageLoading } from '../../../components/ui/Loading';
import type { Vehicle } from '../../../types/vehicle';
import type { WorkOrder } from '../../../types/workshop';
import { isExplicitDemoMode } from '../../../lib/demo-mode';
import { filterWorkOrders, type WorkOrderStatusFilter } from '../utils/filterWorkOrders';
import { WorkOrderStatusBadge } from './WorkOrderStatusBadge';

const visibleStatuses: WorkOrderStatusFilter[] = ['ALL', 'IN_PROGRESS', 'SCHEDULED', 'COMPLETED', 'DRAFT', 'CANCELLED'];

const statusLabels: Record<WorkOrderStatusFilter, string> = {
  ALL: 'Todas las Órdenes',
  IN_PROGRESS: 'En Curso',
  SCHEDULED: 'Programadas',
  COMPLETED: 'Completadas',
  DRAFT: 'Borrador',
  CANCELLED: 'Cancelada',
};

type Props = {
  orders: WorkOrder[];
  vehicles: Vehicle[];
  isLoading: boolean;
  onSelectOrder: (order: WorkOrder) => void;
};

export const WorkOrderList: React.FC<Props> = ({ orders, vehicles, isLoading, onSelectOrder }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<WorkOrderStatusFilter>('ALL');
  const filteredOrders = useMemo(() => filterWorkOrders(orders, searchTerm, statusFilter), [orders, searchTerm, statusFilter]);

  return (
    <>
      <div className="flex flex-col sm:flex-row items-center gap-4 justify-between">
        <div className="w-full sm:w-80">
          <Input
            aria-label="Buscar órdenes de trabajo"
            placeholder="Buscar por ID, servicio o síntoma..."
            leftIcon={<Search className="w-4 h-4" />}
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
          />
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto pb-1">
          {visibleStatuses.map((status) => (
            <button
              key={status}
              type="button"
              aria-pressed={statusFilter === status}
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${statusFilter === status ? 'bg-brand text-white shadow-sm' : 'bg-graphite-800 text-graphite-400 hover:text-platinum hover:bg-graphite-700'}`}
            >
              {statusLabels[status]}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <PageLoading message="Cargando órdenes de trabajo..." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-5">
          {filteredOrders.map((order) => {
            const vehicle = vehicles.find((item) => item.id === order.vehicleId);
            return (
              <Card
                key={order.id}
                className="min-w-0 hover:border-brand/40 transition-all cursor-pointer flex flex-col justify-between focus-within:ring-2 focus-within:ring-brand"
                onClick={() => onSelectOrder(order)}
                onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelectOrder(order); } }}
                tabIndex={0}
                role="button"
                aria-label={`Gestionar orden ${order.id}: ${order.title}`}
              >
                <div>
                  <CardHeader>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-brand">{order.id}</span>
                      <span className="text-graphite-500">•</span>
                      <CardTitle className="min-w-0 line-clamp-2 text-sm text-white break-words">{order.title}</CardTitle>
                    </div>
                    <WorkOrderStatusBadge status={order.status} />
                  </CardHeader>
                  <CardContent className="space-y-3 pt-1">
                    {vehicle && (
                      <div className="flex items-center justify-between text-xs text-graphite-300">
                        <span>Vehículo:</span>
                        <span className="min-w-0 text-right font-semibold text-platinum break-words">{vehicle.year} {vehicle.make} {vehicle.model} ({vehicle.plate})</span>
                      </div>
                    )}
                    <div className="flex items-center justify-between text-xs text-graphite-400">
                      <span>Mecánico:</span>
                      <span className="text-graphite-300">{order.assignedMechanicName || (isExplicitDemoMode() ? order.technicianName : undefined) || 'Sin asignar'}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-graphite-400">
                      <span>Presupuesto:</span>
                      <span className="font-mono font-bold text-platinum">{order.budget ? order.budget.total.toLocaleString() : 'Sin presupuesto registrado'}</span>
                    </div>
                    {order.description && <p className="text-xs text-graphite-400 line-clamp-2 pt-1 border-t border-graphite-700/40">{order.description}</p>}
                  </CardContent>
                </div>
                <div className="p-4 pt-2 border-t border-graphite-700/50 flex items-center justify-between text-xs text-graphite-400">
                  <span className="flex items-center gap-1 font-mono"><Clock className="w-3.5 h-3.5" />Paso {order.workflowStep || 1}/7</span>
                  <span className="text-brand font-semibold flex items-center gap-0.5 whitespace-nowrap">Gestionar flujo <ChevronRight className="w-3.5 h-3.5" /></span>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
};
