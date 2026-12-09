import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Car,
  Clock,
  CheckCircle2,
  Plus,
  ArrowRight,
  Calendar,
  Wrench,
  Info,
  DollarSign,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../../components/ui/Table';
import { workOrderService } from '../../services/workOrderService';
import { vehicleService } from '../../services/vehicleService';
import { WorkOrder, WorkOrderStatus } from '../../types/workshop';
import { Vehicle } from '../../types/vehicle';

import { PageLoading } from '../../components/ui/Loading';
import { WorkshopContextualPanel } from '../../components/ai/ContextualAgentPanel';
import { isExplicitDemoMode } from '../../lib/demo-mode';
import { MobileHome } from '../../components/mobile/MobileHome';

export const WorkshopOverviewPage: React.FC = () => {
  const navigate = useNavigate();
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    const loadData = async () => {
      try {
        const [ord, veh] = await Promise.all([
          workOrderService.getWorkOrders(),
          vehicleService.getVehicles(),
        ]);
        setOrders(ord);
        setVehicles(veh);
      } catch (err) {
        console.error('Error loading workshop overview data', err);
        setLoadError('No se pudieron consultar los datos del taller.');
      } finally {
        setIsLoading(false);
      }
    };
    loadData();
  }, []);

  if (isLoading) {
    return <PageLoading message="Cargando panel de control de taller..." />;
  }
  if (loadError) return <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{loadError}</p>;

  // Metrics calculations
  const activeOrders = orders.filter((o) => o.status === 'IN_PROGRESS');
  const scheduledOrders = orders.filter((o) => o.status === 'SCHEDULED');
  const completedOrders = orders.filter((o) => o.status === 'COMPLETED');
  const pendingApprovalOrders = orders.filter(
    (o) => o.budget?.status === 'PENDING_APPROVAL' || o.status === 'DRAFT'
  );
  const cancelledOrders = orders.filter((order) => order.status === 'CANCELLED');
  const attentionOrders = orders.filter((order) => order.status === 'IN_PROGRESS' || order.status === 'DRAFT' || order.budget?.status === 'PENDING_APPROVAL');
  const isDemo = isExplicitDemoMode();
  const weekOrders = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - (6 - index));
    const dateKey = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
    const count = orders.filter((order) => {
      const createdAt = new Date(order.createdAt);
      return Number.isFinite(createdAt.getTime()) &&
        `${createdAt.getFullYear()}-${createdAt.getMonth()}-${createdAt.getDate()}` === dateKey;
    }).length;
    return { day: date.toLocaleDateString('es-CR', { weekday: 'short' }), orders: count };
  });

  // Status Distribution for Donut Chart
  const STATUS_DISTRIBUTION = [
    { name: 'En curso', value: activeOrders.length, color: '#E5AD52' },
    { name: 'Programadas', value: scheduledOrders.length, color: '#6BAEE8' },
    { name: 'Completadas', value: completedOrders.length, color: '#25B58B' },
    { name: 'Borrador / aprobación', value: pendingApprovalOrders.length, color: '#8FA1AD' },
    { name: 'Canceladas', value: cancelledOrders.length, color: '#F07178' },
  ];

  const statusBadges: Record<WorkOrderStatus, React.ReactNode> = {
    IN_PROGRESS: <Badge variant="warning" size="sm" dot>EN CURSO</Badge>,
    COMPLETED: <Badge variant="success" size="sm" dot>FINALIZADA</Badge>,
    SCHEDULED: <Badge variant="info" size="sm" dot>PROGRAMADA</Badge>,
    DRAFT: <Badge variant="outline" size="sm">BORRADOR</Badge>,
    CANCELLED: <Badge variant="danger" size="sm">CANCELADA</Badge>,
  };

  return (
    <>
    <MobileHome type="workshop" vehicles={vehicles} orders={orders} />
    <div className="hidden space-y-6 md:block">
      {isDemo && <div className="p-3 rounded-xl bg-graphite-800/80 border border-brand/30 flex items-center justify-between text-xs text-graphite-300">
        <div className="flex items-center gap-2">
          <Info className="w-4 h-4 text-brand shrink-0" />
          <span><strong className="text-platinum font-semibold">Modo demostración:</strong> las órdenes y vehículos de este panel son datos ficticios.</span>
        </div>
        <Badge variant="outline" size="sm" className="hidden sm:inline-flex text-[10px]">DEMO</Badge>
      </div>}

      <PageHeader
        title="Consola de Gestión del Taller"
        description="Monitoreo en tiempo real de bahías de servicio, órdenes de trabajo, diagnósticos e historial vehicular."
        actions={
          <div className="flex items-center gap-2.5">
            <Link to="/workshop/vehicles">
              <Button size="sm" variant="outline" leftIcon={<Car className="w-3.5 h-3.5" />}>
                Recepción
              </Button>
            </Link>
            <Link to="/workshop/work-orders">
              <Button size="sm" variant="primary" leftIcon={<Plus className="w-3.5 h-3.5" />}>
                Nueva Orden
              </Button>
            </Link>
          </div>
        }
      />

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Órdenes Activas en Bahía"
          value={activeOrders.length}
          icon={<Wrench className="w-5 h-5" />}
          subtitle={`${activeOrders.length} ${activeOrders.length === 1 ? 'orden en proceso' : 'órdenes en proceso'}`}
        />
        <StatCard
          title="Vehículos en Taller"
          value={vehicles.length}
          icon={<Car className="w-5 h-5" />}
          subtitle="Registrados en expediente"
        />
        <StatCard
          title="Presupuestos por Aprobar"
          value={pendingApprovalOrders.length}
          icon={<DollarSign className="w-5 h-5 text-brand" />}
          subtitle={pendingApprovalOrders.length ? 'Esperando confirmación' : 'Sin presupuestos pendientes'}
        />
        <StatCard
          title="Servicios Finalizados"
          value={completedOrders.length}
          icon={<CheckCircle2 className="w-5 h-5 text-trust" />}
          subtitle="Órdenes marcadas como completadas"
        />
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chart 1: Services by Week AreaChart */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div>
              <CardTitle className="text-base text-white">Órdenes creadas por día</CardTitle>
              <p className="text-xs text-graphite-400 mt-0.5">
                Últimos siete días según la fecha de creación registrada
              </p>
            </div>
            {isDemo && <Badge variant="outline" size="sm">DEMO</Badge>}
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={weekOrders} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorOrders" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#00B8A9" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#00B8A9" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#35434C" vertical={false} />
                  <XAxis dataKey="day" stroke="#8FA1AD" tick={{ fill: '#B4C0C8', fontSize: 12 }} />
                  <YAxis allowDecimals={false} stroke="#8FA1AD" tick={{ fill: '#B4C0C8', fontSize: 12 }} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#29353D', borderColor: '#40505A', borderRadius: '12px', fontSize: '12px' }}
                    labelStyle={{ color: '#F5F8FA', fontWeight: 'bold' }}
                  />
                  <Area type="monotone" dataKey="orders" name="Órdenes" stroke="#00B8A9" strokeWidth={2} fillOpacity={1} fill="url(#colorOrders)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Chart 2: Status Distribution Donut */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base text-white">Distribución de Órdenes</CardTitle>
            <Clock className="w-4 h-4 text-graphite-400" />
          </CardHeader>
          <CardContent>
            <div className="h-52 w-full flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart aria-hidden="true">
                  <Pie
                    data={STATUS_DISTRIBUTION}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={75}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {STATUS_DISTRIBUTION.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} stroke="#202830" strokeWidth={2} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ backgroundColor: '#29353D', borderColor: '#40505A', borderRadius: '8px', fontSize: '12px' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-graphite-700/50 text-xs">
              {STATUS_DISTRIBUTION.map((st) => (
                <div key={st.name} className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: st.color }} />
                  <span className="text-graphite-400 truncate">{st.name}:</span>
                  <span className="font-bold text-platinum">{st.value}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Grid: Recent Orders Table & AI Telemetry Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Table of Recent Orders */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div>
              <CardTitle className="text-base text-white">Órdenes de Trabajo Recientes</CardTitle>
              <p className="text-xs text-graphite-400 mt-0.5">Seguimiento de intervenciones mecánicas y asignación</p>
            </div>
            <Link to="/workshop/work-orders">
              <Button variant="ghost" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
                Ver todas ({orders.length})
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="p-0 sm:p-5">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Orden / Vehículo</TableHead>
                  <TableHead>Placa</TableHead>
                  <TableHead>Mecánico</TableHead>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Acción</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.slice(0, 5).map((wo) => {
                  const veh = vehicles.find((v) => v.id === wo.vehicleId);
                  return (
                    <TableRow key={wo.id}>
                      <TableCell>
                        <div className="space-y-0.5">
                          <span className="font-mono text-xs font-bold text-brand">{wo.id}</span>
                          <p className="text-sm font-semibold text-platinum line-clamp-1">{wo.title}</p>
                          {veh && (
                            <p className="text-[11px] text-graphite-400">
                              {veh.year} {veh.make} {veh.model}
                            </p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-graphite-800 border border-graphite-600/60 text-brand">
                          {veh?.plate || 'SIN PLACA'}
                        </span>
                      </TableCell>
                      <TableCell className="text-xs text-graphite-300">
                        {wo.technicianName || 'Por Asignar'}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-graphite-400">
                        {wo.openedAt ? new Date(wo.openedAt).toLocaleDateString('es-MX', { month: 'short', day: 'numeric' }) : '—'}
                      </TableCell>
                      <TableCell>
                        {statusBadges[wo.status]}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => navigate(`/workshop/work-orders?id=${wo.id}`)}
                          className="text-xs py-1 px-2"
                        >
                          Detalles
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Operational queues from the loaded work-order records */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Wrench className="w-4 h-4 text-brand" />
                <CardTitle className="text-base text-white">Trabajo por atender</CardTitle>
              </div>
              <Badge variant="outline" size="sm">{attentionOrders.length}</Badge>
            </CardHeader>
            <CardContent className="space-y-3">
              {attentionOrders.slice(0, 3).map((order) => {
                const vehicle = vehicles.find((item) => item.id === order.vehicleId);
                return <Link key={order.id} to={`/workshop/work-orders?id=${order.id}`} className="block rounded-xl border border-graphite-700/60 bg-carbon p-3 hover:border-brand/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
                  <div className="flex items-start justify-between gap-3"><p className="text-sm font-semibold text-platinum">{order.title}</p>{statusBadges[order.status]}</div>
                  <p className="mt-1 text-xs text-graphite-400">{vehicle ? `${vehicle.year} ${vehicle.make} ${vehicle.model}` : 'Vehículo sin ficha vinculada'}</p>
                </Link>;
              })}
              {attentionOrders.length === 0 && <p className="text-sm text-graphite-400">No hay órdenes activas, borradores o presupuestos por aprobar.</p>}
              <Link to="/workshop/work-orders" className="block">
                <Button size="sm" variant="outline" className="w-full text-xs">Abrir órdenes de trabajo</Button>
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-trust" />
                <CardTitle className="text-base text-white">Servicios Programados</CardTitle>
              </div>
              <Badge variant="outline" size="sm">{scheduledOrders.length}</Badge>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              {scheduledOrders.slice(0, 4).map((order) => {
                const vehicle = vehicles.find((item) => item.id === order.vehicleId);
                return <Link key={order.id} to={`/workshop/work-orders?id=${order.id}`} className="block rounded-xl border border-graphite-700/60 bg-carbon p-3 hover:border-brand/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
                  <p className="font-semibold text-platinum">{order.title}</p>
                  <p className="mt-1 text-graphite-400">{vehicle ? `${vehicle.year} ${vehicle.make} ${vehicle.model}` : 'Vehículo sin ficha vinculada'}</p>
                </Link>;
              })}
              {scheduledOrders.length === 0 && <p className="text-sm text-graphite-400">No hay órdenes programadas disponibles.</p>}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
    {!isLoading && <div className="mt-6"><WorkshopContextualPanel revisionKey={orders.map((order) => `${order.id}:${order.status}`).join(',')} /></div>}
    </>
  );
};
