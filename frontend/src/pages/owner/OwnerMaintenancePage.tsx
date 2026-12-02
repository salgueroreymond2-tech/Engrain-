import React, { useState, useEffect } from 'react';
import { Wrench, Calendar } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { maintenanceService } from '../../services/maintenanceService';
import { Maintenance } from '../../types/maintenance';
import { PageLoading } from '../../components/ui/Loading';
import { isExplicitDemoMode } from '../../lib/demo-mode';
import { workOrderService } from '../../services/workOrderService';
import type { WorkOrder } from '../../types/workshop';

export const OwnerMaintenancePage: React.FC = () => {
  const [maintenances, setMaintenances] = useState<Maintenance[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [orderError, setOrderError] = useState('');

  useEffect(() => {
    const load = async () => {
      const [maintenanceResult, orderResult] = await Promise.allSettled([maintenanceService.getMaintenances(), workOrderService.getWorkOrders()]);
      if (maintenanceResult.status === 'fulfilled') setMaintenances(maintenanceResult.value);
      else setLoadError(maintenanceResult.reason instanceof Error ? maintenanceResult.reason.message : 'No se pudieron consultar los mantenimientos.');
      if (orderResult.status === 'fulfilled') setWorkOrders(orderResult.value);
      else setOrderError(orderResult.reason instanceof Error ? orderResult.reason.message : 'No se pudieron consultar las órdenes de trabajo.');
      setIsLoading(false);
    };
    load();
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mantenimientos y Servicios"
        description="Consulta los mantenimientos y servicios registrados en ENGRAIN."
      />

      {isExplicitDemoMode() && <Badge variant="warning" size="sm">MODO DEMOSTRACIÓN — REGISTROS SIMULADOS</Badge>}

      {loadError && <div role="alert" className="rounded-xl border border-error/30 bg-error/10 p-4 text-sm text-error">{loadError}</div>}

      {isLoading ? (
        <PageLoading message="Consultando bitácora de servicios..." />
      ) : (
        <div className="space-y-3">
          {!loadError && maintenances.length === 0 && <p className="text-sm text-graphite-400">No hay mantenimientos registrados. Esto no indica que no se hayan realizado servicios.</p>}
          {maintenances.map((m) => (
            <Card key={m.id} className="hover:border-graphite-500 transition-colors">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-carbon border border-graphite-600/50 flex items-center justify-center text-brand shrink-0 mt-0.5">
                    <Wrench className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-bold text-platinum">{m.title}</h4>
                      <Badge variant={m.status === 'COMPLETED' ? 'success' : 'warning'} size="sm" dot>
                        {m.status}
                      </Badge>
                      {m.isSimulated && <Badge variant="warning" size="sm">SIMULADO</Badge>}
                    </div>
                    {m.description && <p className="text-xs text-graphite-400 mt-0.5">{m.description}</p>}
                    <p className="text-xs text-graphite-500 mt-1 font-mono">
                      Kilometraje: {m.mileageKm != null ? `${m.mileageKm.toLocaleString()} km` : 'No disponible'}
                    </p>
                  </div>
                </div>

                <div className="text-xs font-mono text-graphite-400 flex items-center gap-1.5 sm:text-right shrink-0">
                  <Calendar className="w-4 h-4 text-graphite-500" />
                  <span>
                    {m.completedAt
                      ? `Completado el ${new Date(m.completedAt).toLocaleDateString('es-MX')}`
                      : m.dueDate
                      ? `Programado para ${new Date(m.dueDate).toLocaleDateString('es-MX')}`
                      : 'Sin fecha registrada'}
                  </span>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
      {!isLoading && <section className="space-y-3" aria-label="Órdenes de trabajo">
        <h2 className="text-lg font-bold text-ink">Órdenes de trabajo</h2>
        {orderError ? <p role="alert" className="text-sm text-error">{orderError}</p> : workOrders.length === 0 ? <p className="text-sm text-graphite-400">No hay órdenes disponibles para los vehículos autorizados.</p> : workOrders.map((order) => <Card key={order.id}><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-semibold">{order.title}</p><p className="mt-1 text-xs text-graphite-400">Registrada: {new Date(order.openedAt ?? order.createdAt).toLocaleDateString('es-CR')}</p></div><Badge variant="outline" size="sm">{order.status}</Badge></div></Card>)}
        <p className="text-xs text-graphite-400">Una orden registra información del taller y no confirma por sí sola que una reparación se haya realizado.</p>
      </section>}
    </div>
  );
};
