import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Lock,
  Info,
  ChevronRight,
  Upload,
  Search,
  FileCheck,
} from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';
import { Textarea } from '../../components/ui/Textarea';
import { Select } from '../../components/ui/Select';
import { Modal } from '../../components/ui/Modal';
import { workOrderService } from '../../services/workOrderService';
import { vehicleService } from '../../services/vehicleService';
import { evidenceService } from '../../services/evidenceService';
import { WorkOrder, WorkOrderStatus, WorkOrderItem } from '../../types/workshop';
import { Vehicle } from '../../types/vehicle';
import { PageLoading } from '../../components/ui/Loading';
import { useToast } from '../../hooks/useToast';
import { isExplicitDemoMode } from '../../lib/demo-mode';

const STEPS = [
  { id: 1, name: 'Recepción' },
  { id: 2, name: 'Diagnóstico' },
  { id: 3, name: 'Presupuesto' },
  { id: 4, name: 'Aprobación' },
  { id: 5, name: 'Ejecución' },
  { id: 6, name: 'Evidencias' },
  { id: 7, name: 'Finalización' },
];

export const WorkshopWorkOrdersPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { success, warning, error: toastError } = useToast();

  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Detail Modal & Step Workflow states
  const [activeOrder, setActiveOrder] = useState<WorkOrder | null>(null);
  const [currentStep, setCurrentStep] = useState<number>(1);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  // New Work Order Form states
  const [newVehicleId, setNewVehicleId] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newMileage, setNewMileage] = useState('');
  const [completionMileage, setCompletionMileage] = useState('');

  // Evidence upload simulator states
  const [evidenceCategory, setEvidenceCategory] = useState<'BEFORE' | 'DURING' | 'AFTER' | 'COMPONENT' | 'PART' | 'FINDING' | 'OTHER'>('BEFORE');
  const [evidenceWorkOrderItemId, setEvidenceWorkOrderItemId] = useState('');
  const [evidenceNotes, setEvidenceNotes] = useState('');
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [evidencePreviewUrl, setEvidencePreviewUrl] = useState<string | null>(null);
  const [isUploadingEvidence, setIsUploadingEvidence] = useState(false);

  // New Item / Budget procedure states
  const [newItemDesc, setNewItemDesc] = useState('');
  const [newItemPartNumber, setNewItemPartNumber] = useState('');
  const [newItemType, setNewItemType] = useState<'PROCEDURE' | 'PART' | 'DIAGNOSTIC' | 'SUPPLY'>('PROCEDURE');
  const [newItemQty, setNewItemQty] = useState(1);
  const [newItemPrice, setNewItemPrice] = useState(500);

  useEffect(() => {
    if (!evidenceFile || !evidenceFile.type.startsWith('image/')) { setEvidencePreviewUrl(null); return; }
    const previewUrl = URL.createObjectURL(evidenceFile);
    setEvidencePreviewUrl(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [evidenceFile]);

  useEffect(() => {
    const loadData = async () => {
      try {
        const [ord, veh] = await Promise.all([
          workOrderService.getWorkOrders(),
          vehicleService.getVehicles(),
        ]);
        setOrders(ord);
        setVehicles(veh);

        // Check if query param specifies an order id
        const queryOrderId = searchParams.get('id');
        if (queryOrderId) {
          const found = ord.find((o) => o.id === queryOrderId);
          if (found) {
            setActiveOrder(found);
            setCurrentStep(found.workflowStep || 1);
          }
        }
      } catch (err) {
        console.error('Error fetching work orders', err);
      } finally {
        setIsLoading(false);
      }
    };
    loadData();
  }, [searchParams]);

  const handleOpenDetail = async (order: WorkOrder) => {
    try {
      const fresh = await workOrderService.getWorkOrderById(order.id);
      const evidences = await Promise.all((fresh.evidences || []).map(async (evidence) => {
        if (!evidence.mimeType.startsWith('image/')) return evidence;
        try {
          const link = await evidenceService.getPrivateLink(evidence.id);
          return { ...evidence, previewUrl: link.url };
        } catch { return evidence; }
      }));
      const hydrated = { ...fresh, evidences };
      setActiveOrder(hydrated);
      setOrders(orders.map((item) => item.id === hydrated.id ? hydrated : item));
      setCurrentStep(order.workflowStep || 1);
    } catch (err: any) {
      toastError('No se pudo abrir la orden', err.message);
    }
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newVehicleId || !newTitle) {
      warning('Campos requeridos', 'Selecciona un vehículo e ingresa un título de servicio.');
      return;
    }

    try {
      const created = await workOrderService.createWorkOrder({
        vehicleId: newVehicleId,
        title: newTitle,
        description: newDescription,
        ...(newMileage !== '' ? { receptionMileageKm: Number(newMileage) } : {}),
        status: 'IN_PROGRESS',
        workflowStep: 1,
      });

      setOrders([created, ...orders]);
      success('Orden creada exitosamente', `Orden ${created.id} abierta para intervención.`);
      setIsCreateModalOpen(false);
      setActiveOrder(created);
      setCurrentStep(1);
    } catch (err: any) {
      toastError('Error al crear orden', err.message);
    }
  };

  // Step 3: Add item to budget
  const handleAddItemToBudget = async () => {
    if (!activeOrder || !newItemDesc) return;
    const itemTotal = newItemQty * newItemPrice;
    const newItem: WorkOrderItem = {
      id: `item-${Date.now()}`,
      type: newItemType,
      description: newItemDesc,
      ...(newItemPartNumber ? { partNumber: newItemPartNumber } : {}),
      quantity: newItemQty,
      unitPrice: newItemPrice,
      totalPrice: itemTotal,
      completed: false,
    };

    const currentItems = activeOrder.items || [];
    const updatedItems = [...currentItems, newItem];
    const subtotal = updatedItems.reduce((acc, it) => acc + it.totalPrice, 0);
    const tax = subtotal * 0.16;
    const total = subtotal + tax;

    const updated = await workOrderService.updateWorkOrder(activeOrder.id, {
      items: updatedItems,
      budget: {
        subtotal,
        tax,
        total,
        status: activeOrder.budget?.status || 'PENDING_APPROVAL',
      },
    });

    if (updated) {
      setActiveOrder(updated);
      setOrders(orders.map((o) => (o.id === updated.id ? updated : o)));
      setNewItemDesc('');
      setNewItemPartNumber('');
      success('Procedimiento agregado', 'El presupuesto ha sido actualizado.');
    }
  };

  // Step 4: Toggle client approval (Simulated / Contract demo)
  const handleToggleApproval = async (status: 'APPROVED' | 'REJECTED') => {
    if (!activeOrder) return;
    if (!isExplicitDemoMode()) {
      warning('Aprobación no disponible', 'La autorización digital del propietario todavía no está conectada en esta instalación.');
      return;
    }
    const updated = await workOrderService.updateWorkOrder(activeOrder.id, {
      budget: {
        ...(activeOrder.budget || { subtotal: 0, tax: 0, total: 0 }),
        status,
        approvedAt: new Date().toISOString(),
        approvedBy: status === 'APPROVED' ? 'Confirmación digital del Propietario (Demo)' : undefined,
      },
      workflowStep: status === 'APPROVED' ? 5 : 4,
    });
    if (updated) {
      setActiveOrder(updated);
      setOrders(orders.map((o) => (o.id === updated.id ? updated : o)));
      if (status === 'APPROVED') {
        success('Presupuesto aprobado', 'La orden avanza automáticamente a la etapa de Ejecución.');
        setCurrentStep(5);
      } else {
        warning('Presupuesto rechazado', 'Se notificó al propietario para revisión de costos.');
      }
    }
  };

  // Step 5: Toggle procedure completion in execution checklist
  const handleToggleProcedureCompletion = async (itemId: string) => {
    if (!activeOrder || !activeOrder.items) return;
    const updatedItems = activeOrder.items.map((it) => {
      if (it.id !== itemId) return it;
      const completed = !it.completed;
      const status: NonNullable<WorkOrderItem['status']> = it.type === 'PART' || it.type === 'SUPPLY' ? (completed ? 'USED' : 'REQUESTED') : (completed ? 'COMPLETED' : 'PENDING');
      return { ...it, completed, status };
    });
    const updated = await workOrderService.updateWorkOrder(activeOrder.id, {
      items: updatedItems,
    });
    if (updated) {
      setActiveOrder(updated);
      setOrders(orders.map((o) => (o.id === updated.id ? updated : o)));
    }
  };

  const handleSetWorkItemStatus = async (itemId: string, status: NonNullable<WorkOrderItem['status']>) => {
    if (!activeOrder?.items) return;
    const updatedItems = activeOrder.items.map((item) => item.id === itemId ? { ...item, status, completed: status === 'COMPLETED' || status === 'USED' } : item);
    try {
      const updated = await workOrderService.updateWorkOrder(activeOrder.id, { items: updatedItems });
      setActiveOrder(updated);
      setOrders(orders.map((order) => order.id === updated.id ? updated : order));
    } catch (err: any) { toastError('No se pudo actualizar la actividad', err.message); }
  };

  // Step 6: Evidence upload handling
  const handleUploadEvidence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrder || !evidenceFile) {
      warning('Selecciona un archivo', 'Elige una fotografía o documento en formato JPG, PNG o PDF.');
      return;
    }

    // Size limit check (< 10MB)
    if (evidenceFile.size > 10 * 1024 * 1024) {
      toastError('Archivo demasiado pesado', 'El tamaño máximo permitido es 10 MB.');
      return;
    }

    setIsUploadingEvidence(true);
    try {
      await evidenceService.uploadWorkOrderEvidence(activeOrder.id, evidenceFile, { category: evidenceCategory, description: evidenceNotes, workOrderItemId: evidenceWorkOrderItemId || undefined });
      const fresh = await workOrderService.getWorkOrderById(activeOrder.id);
      const evidences = await Promise.all((fresh.evidences || []).map(async (evidence) => {
        if (!evidence.mimeType.startsWith('image/')) return evidence;
        try {
          const link = await evidenceService.getPrivateLink(evidence.id);
          return { ...evidence, previewUrl: link.url };
        } catch { return evidence; }
      }));
      const updated = { ...fresh, evidences };
      setActiveOrder(updated);
      setOrders(orders.map((o) => (o.id === updated.id ? updated : o)));
        setEvidenceFile(null);
        setEvidenceNotes('');
        setEvidenceWorkOrderItemId('');
        success('Evidencia registrada', 'El archivo se integró a la bitácora técnica de la orden.');
    } catch (err: any) {
      toastError('Error al subir evidencia', err.message);
    } finally {
      setIsUploadingEvidence(false);
    }
  };

  // Step 7: Finalize work order & seal into vehicle timeline
  const handleFinalizeWorkOrder = async () => {
    if (!activeOrder) return;
    try {
      const updated = await workOrderService.updateWorkOrder(activeOrder.id, {
        status: 'COMPLETED',
        ...(completionMileage !== '' ? { completionMileageKm: Number(completionMileage) } : {}),
      });
      setActiveOrder(updated);
      setOrders(orders.map((o) => (o.id === updated.id ? updated : o)));
      success('Orden finalizada', updated.maintenanceRecords?.length ? 'La orden y su mantenimiento quedaron registrados en el historial.' : 'La orden fue finalizada.');
    } catch (err: any) {
      toastError('Error al finalizar orden', err.message);
    }
  };

  const statusBadges: Record<WorkOrderStatus, React.ReactNode> = {
    IN_PROGRESS: <Badge variant="warning" size="sm" dot>EN CURSO</Badge>,
    COMPLETED: <Badge variant="success" size="sm" dot>COMPLETADA</Badge>,
    SCHEDULED: <Badge variant="info" size="sm" dot>PROGRAMADA</Badge>,
    DRAFT: <Badge variant="outline" size="sm">BORRADOR</Badge>,
    CANCELLED: <Badge variant="danger" size="sm">CANCELADA</Badge>,
  };

  const filteredOrders = orders.filter((o) => {
    const matchesSearch =
      o.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      o.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      o.description?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || o.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Órdenes de Trabajo y Proceso Técnico"
        description="Flujo paso a paso desde recepción y diagnóstico hasta presupuesto, ejecución de repuestos y evidencias."
        actions={
          <Button
            size="sm"
            variant="primary"
            leftIcon={<Plus className="w-3.5 h-3.5" />}
            onClick={() => setIsCreateModalOpen(true)}
          >
            Nueva orden de trabajo
          </Button>
        }
      />

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center gap-4 justify-between">
        <div className="w-full sm:w-80">
          <Input
            aria-label="Buscar órdenes de trabajo"
            placeholder="Buscar por ID, servicio o síntoma..."
            leftIcon={<Search className="w-4 h-4" />}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto pb-1">
          {['ALL', 'IN_PROGRESS', 'SCHEDULED', 'COMPLETED', 'DRAFT'].map((st) => (
            <button
              key={st}
              type="button"
              aria-pressed={statusFilter === st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                statusFilter === st
                  ? 'bg-brand text-white shadow-sm'
                  : 'bg-graphite-800 text-graphite-400 hover:text-platinum hover:bg-graphite-700'
              }`}
            >
              {st === 'ALL' && 'Todas las Órdenes'}
              {st === 'IN_PROGRESS' && 'En Curso'}
              {st === 'SCHEDULED' && 'Programadas'}
              {st === 'COMPLETED' && 'Completadas'}
              {st === 'DRAFT' && 'Borrador'}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <PageLoading message="Cargando órdenes de trabajo..." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-5">
          {filteredOrders.map((wo) => {
            const veh = vehicles.find((v) => v.id === wo.vehicleId);
            return (
              <Card
                key={wo.id}
                className="min-w-0 hover:border-brand/40 transition-all cursor-pointer flex flex-col justify-between focus-within:ring-2 focus-within:ring-brand"
                onClick={() => handleOpenDetail(wo)}
                onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); handleOpenDetail(wo); } }}
                tabIndex={0}
                role="button"
                aria-label={`Gestionar orden ${wo.id}: ${wo.title}`}
              >
                <div>
                  <CardHeader>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-brand">{wo.id}</span>
                      <span className="text-graphite-500">•</span>
                      <CardTitle className="min-w-0 line-clamp-2 text-sm text-white break-words">{wo.title}</CardTitle>
                    </div>
                    {statusBadges[wo.status]}
                  </CardHeader>
                  <CardContent className="space-y-3 pt-1">
                    {veh && (
                      <div className="flex items-center justify-between text-xs text-graphite-300">
                        <span>Vehículo:</span>
                        <span className="min-w-0 text-right font-semibold text-platinum break-words">
                          {veh.year} {veh.make} {veh.model} ({veh.plate})
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between text-xs text-graphite-400">
                      <span>Mecánico:</span>
                      <span className="text-graphite-300">{wo.assignedMechanicName || (isExplicitDemoMode() ? wo.technicianName : undefined) || 'Sin asignar'}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-graphite-400">
                      <span>Presupuesto:</span>
                      <span className="font-mono font-bold text-platinum">
                        {wo.budget ? `${wo.budget.total.toLocaleString()} MXN` : 'Sin presupuesto registrado'}
                      </span>
                    </div>
                    {wo.description && (
                      <p className="text-xs text-graphite-400 line-clamp-2 pt-1 border-t border-graphite-700/40">
                        {wo.description}
                      </p>
                    )}
                  </CardContent>
                </div>

                <div className="p-4 pt-2 border-t border-graphite-700/50 flex items-center justify-between text-xs text-graphite-400">
                  <span className="flex items-center gap-1 font-mono">
                    <Clock className="w-3.5 h-3.5" />
                    Paso {wo.workflowStep || 1}/7
                  </span>
                  <span className="text-brand font-semibold flex items-center gap-0.5 whitespace-nowrap">
                    Gestionar flujo <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* CREATE WORK ORDER MODAL */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Aperturar Orden de Trabajo"
        description="Ingresa los datos iniciales para asignar una bahía de trabajo y técnico responsable."
        size="lg"
      >
        <form onSubmit={handleCreateOrder} className="space-y-4">
          <Select
            label="Vehículo en Bahía"
            value={newVehicleId}
            onChange={(e) => setNewVehicleId(e.target.value)}
            placeholder="Selecciona el vehículo..."
            options={vehicles.map((v) => ({
              value: v.id,
              label: `${v.plate} — ${v.year} ${v.make} ${v.model} (${v.mileageKm.toLocaleString()} km)`,
            }))}
          />

          <Input
            label="Título de la Orden de Trabajo"
            placeholder="Ej. Servicio de Afinación Mayor y Balatas Cerámicas"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
          />

          <div className="grid grid-cols-1 gap-4">
            <Input
              label="Kilometraje Actual (km)"
              type="number"
              value={newMileage}
              onChange={(e) => setNewMileage(e.target.value)}
            />
          </div>

          <Textarea
            label="Descripción del Trabajo y Síntomas Reportados"
            placeholder="Indicios del cliente, ruidos o revisiones solicitadas..."
            value={newDescription}
            onChange={(e) => setNewDescription(e.target.value)}
            rows={3}
          />

          <div className="pt-3 border-t border-graphite-700/60 flex items-center justify-end gap-3">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setIsCreateModalOpen(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" variant="primary" size="sm">
              Crear Orden
            </Button>
          </div>
        </form>
      </Modal>

      {/* DETAILED WORK ORDER FLOW MODAL (7 STEPS) */}
      {activeOrder && (
        <Modal
          isOpen={!!activeOrder}
          onClose={() => setActiveOrder(null)}
          title={`Orden ${activeOrder.id}: ${activeOrder.title}`}
          description={`Vehículo: ${vehicles.find((v) => v.id === activeOrder.vehicleId)?.make} ${vehicles.find((v) => v.id === activeOrder.vehicleId)?.model} (${vehicles.find((v) => v.id === activeOrder.vehicleId)?.plate})`}
          size="xl"
          footer={
            <div className="flex items-center justify-between w-full text-xs">
              <div className="flex items-center gap-2">
                {activeOrder.status === 'COMPLETED' ? (
                  <Badge variant="success" size="sm" dot>ORDEN FINALIZADA</Badge>
                ) : (
                  <Badge variant="warning" size="sm" dot>ORDEN ACTIVA EN BAHÍA</Badge>
                )}
                {activeOrder.status === 'COMPLETED' && (
                  <span className="text-graphite-400 flex items-center gap-1">
                    <Lock className="w-3.5 h-3.5 text-trust" /> Protegido
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setCurrentStep(Math.max(1, currentStep - 1))}
                  disabled={currentStep === 1}
                >
                  Anterior
                </Button>
                {currentStep < 7 ? (
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => setCurrentStep(Math.min(7, currentStep + 1))}
                  >
                    Siguiente Paso
                  </Button>
                ) : (
                  activeOrder.status !== 'COMPLETED' && (
                    <Button
                      size="sm"
                      variant="success"
                      onClick={handleFinalizeWorkOrder}
                      leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                    >
                      Finalizar orden
                    </Button>
                  )
                )}
              </div>
            </div>
          }
        >
          <div className="space-y-6">
            {/* Step Breadcrumb / Progress Bar */}
            <div className="flex items-center justify-between gap-1 overflow-x-auto pb-2 border-b border-graphite-700/60">
              {STEPS.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setCurrentStep(s.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                    currentStep === s.id
                      ? 'bg-brand text-[#082321] shadow-brand-glow'
                      : currentStep > s.id
                      ? 'bg-trust/15 text-trust border border-trust/30'
                      : 'bg-carbon text-graphite-400 hover:text-platinum'
                  }`}
                >
                  <span className="w-4 h-4 rounded-full bg-graphite-800 text-[10px] flex items-center justify-center font-mono">
                    {s.id}
                  </span>
                  <span>{s.name}</span>
                </button>
              ))}
            </div>

            {/* STEP 1: RECEPCIÓN */}
            {currentStep === 1 && (
              <div className="space-y-4">
                <h4 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <span className="text-brand">Paso 1:</span> Recepción e Inventario Inicial
                </h4>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-carbon-900 border border-graphite-700/60">
                    <span className="text-graphite-400 block">Kilometraje al Recibir:</span>
                    <span className="font-mono font-bold text-base text-platinum">
                      {activeOrder.receptionMileageKm !== undefined ? `${activeOrder.receptionMileageKm.toLocaleString()} km` : 'No registrado'}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-carbon-900 border border-graphite-700/60">
                    <span className="text-graphite-400 block">Técnico Asignado:</span>
                    <span className="font-bold text-sm text-platinum">
                      {activeOrder.assignedMechanicName || (isExplicitDemoMode() ? activeOrder.technicianName : undefined) || 'No asignado'}
                    </span>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-carbon-900 border border-graphite-700/60 space-y-1 text-xs">
                  <span className="text-graphite-400 font-semibold block">Síntomas / Motivo de Visita:</span>
                  <p className="text-graphite-200 leading-relaxed">
                    {activeOrder.symptoms || activeOrder.description || 'Revisión periódica y mantenimiento regular.'}
                  </p>
                </div>
              </div>
            )}

            {/* STEP 2: DIAGNÓSTICO */}
            {currentStep === 2 && (
              <div className="space-y-4">
                <h4 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <span className="text-brand">Paso 2:</span> Diagnóstico Técnico y Códigos DTC
                </h4>
                <div className="p-4 rounded-xl bg-carbon-900 border border-graphite-700/60 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-graphite-300">Códigos de Falla Escaneados (OBD2)</span>
                    <Badge variant={activeOrder.diagnosticDtcCodes?.length ? 'warning' : 'success'} size="sm">
                      {activeOrder.diagnosticDtcCodes?.length ? `${activeOrder.diagnosticDtcCodes.length} DTCs` : 'Sin Códigos'}
                    </Badge>
                  </div>
                  {activeOrder.diagnosticDtcCodes?.length ? (
                    <div className="flex flex-wrap gap-2">
                      {activeOrder.diagnosticDtcCodes.map((code) => (
                        <span key={code} className="px-2.5 py-1 rounded-lg bg-carbon border border-brand/40 font-mono text-xs text-brand font-bold">
                          {code}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-trust flex items-center gap-1.5">
                      <Info className="w-4 h-4" /> No hay una lectura de diagnóstico asociada a esta orden.
                    </p>
                  )}
                  <div className="pt-2 border-t border-graphite-700/60">
                    <span className="text-xs text-graphite-400 block mb-1">Dictamen Técnico:</span>
                    <p className="text-xs text-graphite-200">
                      {activeOrder.technicalDiagnosis || 'Se ejecutó prueba visual de 25 puntos y lectura de parámetros en ralentí.'}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 3: PRESUPUESTO */}
            {currentStep === 3 && (
              <div className="space-y-4">
                <h4 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <span className="text-brand">Paso 3:</span> Presupuesto y Desglose de Procedimientos
                </h4>

                {/* Table of items */}
                <div className="rounded-xl border border-graphite-700/60 overflow-hidden">
                  <table className="w-full text-left text-xs text-platinum">
                    <thead className="bg-carbon-900 border-b border-graphite-700 text-graphite-400 uppercase">
                      <tr>
                        <th className="p-2.5">Tipo</th>
                        <th className="p-2.5">Descripción</th>
                        <th className="p-2.5 text-center">Cant.</th>
                        <th className="p-2.5 text-right">Unitario</th>
                        <th className="p-2.5 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-graphite-700/40 bg-graphite-800/40">
                      {activeOrder.items?.map((it) => (
                        <tr key={it.id}>
                          <td className="p-2.5">
                            <Badge variant="outline" size="sm" className="text-[10px]">{it.type}</Badge>
                          </td>
                          <td className="p-2.5 font-medium">{it.description}</td>
                          <td className="p-2.5 text-center font-mono">{it.quantity}</td>
                          <td className="p-2.5 text-right font-mono">${it.unitPrice.toLocaleString()}</td>
                          <td className="p-2.5 text-right font-mono font-bold text-brand">${it.totalPrice.toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Financial Summary */}
                {activeOrder.budget ? <div className="p-3 rounded-xl bg-carbon-900 border border-graphite-700/60 flex justify-end">
                  <div className="w-64 space-y-1 text-xs">
                    <div className="flex justify-between text-graphite-400">
                      <span>Subtotal:</span>
                      <span className="font-mono text-platinum">${activeOrder.budget?.subtotal.toLocaleString() || 0} MXN</span>
                    </div>
                    <div className="flex justify-between text-graphite-400">
                      <span>IVA (16%):</span>
                      <span className="font-mono text-platinum">${activeOrder.budget?.tax.toLocaleString() || 0} MXN</span>
                    </div>
                    <div className="flex justify-between text-sm font-bold text-white pt-1 border-t border-graphite-700">
                      <span>Total Presupuestado:</span>
                      <span className="font-mono text-brand">${activeOrder.budget?.total.toLocaleString() || 0} MXN</span>
                    </div>
                  </div>
                </div> : <p className="text-xs text-graphite-400">No hay un presupuesto persistido para esta orden.</p>}

                {/* Add procedure form */}
                {activeOrder.status !== 'COMPLETED' && (
                  <div className="p-3 rounded-xl bg-carbon border border-graphite-700/60 space-y-2">
                    <span className="text-xs font-semibold text-graphite-300">Añadir Procedimiento o Refacción</span>
                    <div className="grid grid-cols-1 sm:grid-cols-6 gap-2">
                      <Select
                        value={newItemType}
                        onChange={(e) => setNewItemType(e.target.value as any)}
                        options={[
                          { value: 'PROCEDURE', label: 'Procedimiento' },
                          { value: 'PART', label: 'Refacción' },
                          { value: 'DIAGNOSTIC', label: 'Diagnóstico' },
                          { value: 'SUPPLY', label: 'Insumo' },
                        ]}
                        className="sm:col-span-2 text-xs"
                      />
                      <Input
                        placeholder="Descripción..."
                        value={newItemDesc}
                        onChange={(e) => setNewItemDesc(e.target.value)}
                        className="sm:col-span-2 text-xs"
                      />
                      <Input
                        type="number"
                        placeholder="Cant."
                        value={newItemQty}
                        onChange={(e) => setNewItemQty(Math.max(1, Number(e.target.value)))}
                        className="text-xs"
                      />
                      <div className="flex gap-1.5">
                        <Input
                          type="number"
                          placeholder="Precio"
                          value={newItemPrice}
                          onChange={(e) => setNewItemPrice(Number(e.target.value))}
                          className="text-xs"
                        />
                        <Button size="sm" variant="primary" onClick={handleAddItemToBudget}>
                          +
                        </Button>
                      </div>
                    </div>
                    {(newItemType === 'PART' || newItemType === 'SUPPLY') && <Input label="Número de pieza (opcional)" value={newItemPartNumber} onChange={(event) => setNewItemPartNumber(event.target.value)} className="text-xs" />}
                  </div>
                )}
              </div>
            )}

            {/* STEP 4: APROBACIÓN */}
            {currentStep === 4 && (
              <div className="space-y-4">
                <h4 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <span className="text-brand">Paso 4:</span> Aprobación del Propietario
                </h4>

                <div className="p-4 rounded-xl bg-carbon-900 border border-graphite-700/60 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-graphite-300">Estado de Consentimiento:</span>
                    <Badge
                      variant={
                        activeOrder.budget?.status === 'APPROVED'
                          ? 'success'
                          : activeOrder.budget?.status === 'REJECTED'
                          ? 'danger'
                          : 'warning'
                      }
                      size="sm"
                    >
                      {activeOrder.budget?.status || 'SIN PRESUPUESTO'}
                    </Badge>
                  </div>

                  <p className="text-xs text-graphite-400 leading-relaxed">
                    {activeOrder.budget ? <>Total informativo: <strong className="text-brand font-mono">${activeOrder.budget.total.toLocaleString()} MXN</strong>.</> : 'No hay total de presupuesto registrado. La aprobación digital del propietario no está disponible en esta instalación.'}
                  </p>

                  <div className="p-3 rounded-lg bg-carbon border border-graphite-700/50 text-[11px] text-graphite-400">
                    <Info className="w-3.5 h-3.5 text-brand inline mr-1" />
                    <strong>Aviso de Demostración:</strong> La aprobación final requiere firma digital del cliente en la API. En este entorno puedes simular la autorización para continuar con el flujo técnico.
                  </div>

                  {activeOrder.status !== 'COMPLETED' && (
                    <div className="pt-2 flex gap-3">
                      <Button
                        size="sm"
                        variant="success"
                        onClick={() => handleToggleApproval('APPROVED')}
                        disabled={!isExplicitDemoMode()}
                      >
                        Registrar Aprobación de Cliente
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => handleToggleApproval('REJECTED')}
                        disabled={!isExplicitDemoMode()}
                      >
                        Marcar como Rechazado
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* STEP 5: EJECUCIÓN */}
            {currentStep === 5 && (
              <div className="space-y-4">
                <h4 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <span className="text-brand">Paso 5:</span> Ejecución de Actividades Técnicas
                </h4>

                <div className="space-y-2">
                  <p className="text-xs text-graphite-400">
                    Marca cada actividad completada por el técnico responsable para validar el cumplimiento:
                  </p>
                  {activeOrder.items?.map((it) => (
                    <div
                      key={it.id}
                      onClick={() => activeOrder.status !== 'COMPLETED' && handleToggleProcedureCompletion(it.id)}
                      className={`p-3 rounded-xl border flex items-center justify-between text-xs cursor-pointer transition-all ${
                        it.completed
                          ? 'bg-trust/10 border-trust/40 text-platinum'
                          : 'bg-carbon-900 border-graphite-700/60 text-graphite-400 hover:border-graphite-500'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-5 h-5 rounded-md flex items-center justify-center border ${
                            it.completed ? 'bg-trust border-trust text-white' : 'border-graphite-500 bg-carbon'
                          }`}
                        >
                          {it.completed && <CheckCircle2 className="w-3.5 h-3.5" />}
                        </div>
                        <div>
                          <p className="font-semibold">{it.description}</p>
                          <span className="text-[10px] text-graphite-400 font-mono">
                            {it.type} • Cantidad: {it.quantity}
                          </span>
                        </div>
                      </div>
                      <Badge variant={it.completed ? 'success' : 'outline'} size="sm">
                        {it.status || (it.completed ? 'COMPLETED' : it.type === 'PART' || it.type === 'SUPPLY' ? 'REQUESTED' : 'PENDING')}
                      </Badge>
                      <select aria-label={`Estado de ${it.description}`} value={it.status || (it.completed ? (it.type === 'PART' || it.type === 'SUPPLY' ? 'USED' : 'COMPLETED') : (it.type === 'PART' || it.type === 'SUPPLY' ? 'REQUESTED' : 'PENDING'))} onClick={(event) => event.stopPropagation()} onChange={(event) => handleSetWorkItemStatus(it.id, event.target.value as NonNullable<WorkOrderItem['status']>)} className="rounded border border-graphite-600 bg-carbon px-2 py-1 text-[10px] text-platinum">
                        {(it.type === 'PART' || it.type === 'SUPPLY' ? ['REQUESTED', 'RESERVED', 'USED', 'RETURNED'] : ['PENDING', 'COMPLETED', 'CANCELLED']).map((status) => <option key={status} value={status}>{status}</option>)}
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* STEP 6: EVIDENCIAS */}
            {currentStep === 6 && (
              <div className="space-y-4">
                <h4 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <span className="text-brand">Paso 6:</span> Sistema de Evidencias Fotográficas y Facturas
                </h4>

                <div className="p-3 rounded-xl bg-carbon-900 border border-brand/30 text-xs text-graphite-300">
                  <Info className="w-3.5 h-3.5 text-brand inline mr-1" />
                  Los archivos se guardan de forma privada y sólo se muestran con acceso vigente. El hash acredita que el archivo no cambió desde su carga, no demuestra por sí solo que el trabajo se realizó.
                </div>

                {/* Evidence Gallery */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {activeOrder.evidences?.map((evi) => (
                    <div key={evi.id} className="p-3 rounded-xl bg-carbon-900 border border-graphite-700/60 space-y-2">
                      <div className="flex items-center justify-between">
                        <Badge variant="warning" size="sm">{evi.category}</Badge>
                        <span className="text-[10px] font-mono text-graphite-400">
                          {(evi.sizeBytes / 1024).toFixed(0)} KB
                        </span>
                      </div>
                      {evi.previewUrl ? (
                        <img
                          src={evi.previewUrl}
                          alt={evi.fileName}
                          className="w-full h-28 object-cover rounded-lg border border-graphite-700"
                        />
                      ) : (
                        <div className="w-full h-28 rounded-lg bg-carbon border border-graphite-700 flex items-center justify-center text-graphite-500">
                          <FileCheck className="w-8 h-8" />
                        </div>
                      )}
                      <p className="text-xs font-semibold text-platinum truncate">{evi.fileName}</p>
                      {evi.notes && <p className="text-[11px] text-graphite-400 line-clamp-1">{evi.notes}</p>}
                      <p className="text-[10px] text-graphite-400">Subida {new Date(evi.createdAt).toLocaleString()} · {evi.uploadedBy?.name || evi.uploadedByUserId || 'Responsable no disponible'}</p>
                      {evi.workOrderLineItemId && <p className="text-[10px] text-graphite-400">Actividad: {activeOrder.items?.find((item) => item.id === evi.workOrderLineItemId)?.description || 'Actividad vinculada'}</p>}
                    </div>
                  ))}
                </div>

                {/* Upload Form */}
                {activeOrder.status !== 'COMPLETED' && (
                  <form onSubmit={handleUploadEvidence} className="p-4 rounded-xl bg-carbon border border-graphite-700/60 space-y-3">
                    <span className="text-xs font-semibold text-white block">Adjuntar Nueva Evidencia</span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <Select
                        label="Categoría"
                        value={evidenceCategory}
                        onChange={(e) => setEvidenceCategory(e.target.value as any)}
                        options={[
                          { value: 'BEFORE', label: 'Fotografía Antes' },
                          { value: 'AFTER', label: 'Fotografía Después' },
                          { value: 'DURING', label: 'Fotografía durante el trabajo' },
                          { value: 'COMPONENT', label: 'Componente' },
                          { value: 'PART', label: 'Pieza' },
                          { value: 'FINDING', label: 'Hallazgo adicional' },
                          { value: 'OTHER', label: 'Otro documento' },
                        ]}
                      />
                      <div className="sm:col-span-2">
                        <Input
                          label="Observaciones de la evidencia"
                          placeholder="Ej. Pieza sustituida con número de lote visible..."
                          value={evidenceNotes}
                          onChange={(e) => setEvidenceNotes(e.target.value)}
                        />
                      </div>
                    </div>

                    {!!activeOrder.items?.length && <Select label="Asociar a actividad (opcional)" value={evidenceWorkOrderItemId} onChange={(event) => setEvidenceWorkOrderItemId(event.target.value)} options={[{ value: '', label: 'Evidencia general de la orden' }, ...activeOrder.items.map((item) => ({ value: item.id, label: item.description }))]} />}

                    {evidenceFile && <div className="flex items-center gap-3 rounded-lg border border-graphite-700 p-2">{evidencePreviewUrl && <img src={evidencePreviewUrl} alt="Vista previa local de evidencia" className="h-20 w-28 rounded object-cover" />}<span className="text-xs text-graphite-300">{evidencePreviewUrl ? 'Vista previa local.' : evidenceFile.name} El archivo se guarda únicamente cuando lo registras.</span><Button type="button" size="sm" variant="ghost" onClick={() => setEvidenceFile(null)}>Quitar archivo</Button></div>}

                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
                      <div className="flex flex-wrap items-center gap-3"><label className="text-xs text-graphite-300">Elegir fotografía o PDF<input type="file" accept="image/*,application/pdf" onChange={(e) => e.target.files?.[0] && setEvidenceFile(e.target.files[0])} className="mt-1 block max-w-56 text-xs" /></label><label className="text-xs text-graphite-300">Tomar foto<input type="file" accept="image/*" capture="environment" onChange={(e) => e.target.files?.[0] && setEvidenceFile(e.target.files[0])} className="mt-1 block max-w-56 text-xs" /></label></div>
                      <Button
                        type="submit"
                        size="sm"
                        variant="primary"
                        isLoading={isUploadingEvidence}
                        leftIcon={<Upload className="w-3.5 h-3.5" />}
                      >
                        Agregar evidencia
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {/* STEP 7: FINALIZACIÓN */}
            {currentStep === 7 && (
              <div className="space-y-4">
                <h4 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <span className="text-brand">Paso 7:</span> Resumen de Orden y Sellado Criptográfico
                </h4>

                <div className="p-4 rounded-2xl bg-carbon-900 border border-graphite-700/60 space-y-4 text-xs">
                  <div className="flex items-center justify-between border-b border-graphite-700/60 pb-3">
                    <div>
                      <span className="font-mono text-sm font-bold text-brand">{activeOrder.id}</span>
                      <h3 className="text-base font-bold text-white">{activeOrder.title}</h3>
                    </div>
                    {statusBadges[activeOrder.status]}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <span className="text-graphite-400 block">Responsable registrado:</span>
                    <span className="font-semibold text-platinum">{activeOrder.assignedMechanicName || activeOrder.closedByName || (isExplicitDemoMode() ? activeOrder.technicianName : undefined) || 'No identificado'}</span>
                    </div>
                    <div>
                      <span className="text-graphite-400 block">Kilometraje Final:</span>
                      <span className="font-mono font-semibold text-platinum">
                          {activeOrder.completionMileageKm?.toLocaleString() || 'No registrado'} km
                      </span>
                    </div>
                    <div>
                      <span className="text-graphite-400 block">Evidencias Adjuntas:</span>
                      <span className="font-semibold text-trust">{activeOrder.evidences?.length || 0} guardadas</span>
                    </div>
                    <div>
                      <span className="text-graphite-400 block">Importe Facturado:</span>
                      <span className="font-mono font-bold text-brand">{activeOrder.budget ? `$${activeOrder.budget.total.toLocaleString()} MXN` : 'No registrado'}</span>
                    </div>
                  </div>

                  {!!activeOrder.items?.length && <div className="space-y-1 border-t border-graphite-700/60 pt-3"><p className="font-semibold text-graphite-300">Servicios y piezas de la orden</p>{activeOrder.items.map((item) => <p key={item.id} className="flex justify-between gap-3 text-graphite-300"><span>{item.description} {item.partNumber ? `(${item.partNumber})` : ''}</span><span>{item.status || (item.completed ? 'COMPLETED' : item.type === 'PART' || item.type === 'SUPPLY' ? 'REQUESTED' : 'PENDING')}</span></p>)}</div>}
                  {!activeOrder.evidences?.length && <p className="text-xs text-warning">No se adjuntó evidencia fotográfica a esta orden.</p>}

                  {activeOrder.status === 'COMPLETED' ? (
                    <div className="p-3.5 rounded-xl bg-trust/10 border border-trust/40 flex items-center gap-3 text-trust">
                      <ShieldCheck className="w-6 h-6 shrink-0" />
                      <div>
                        <p className="font-bold">Trabajo registrado en el historial</p>
                        <p className="text-[11px] text-graphite-300">
                          La orden y el mantenimiento asociado se guardaron juntos. El hash verifica la integridad de datos, no certifica la reparación.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3.5 rounded-xl bg-brand/10 border border-brand/30 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-bold text-platinum">Revisa el trabajo completado antes de cerrar</p>
                        <p className="text-[11px] text-graphite-400">
                          Se requiere una actividad completada o una pieza marcada como usada. El cierre guarda el mantenimiento en el historial.
                        </p>
                      </div>
                      <Input label="Kilometraje final (opcional)" type="number" min={0} value={completionMileage} onChange={(event) => setCompletionMileage(event.target.value)} />
                      <Button
                        size="sm"
                        variant="success"
                        onClick={handleFinalizeWorkOrder}
                        leftIcon={<CheckCircle2 className="w-4 h-4" />}
                      >
                        Sellar Orden Ahora
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
};
