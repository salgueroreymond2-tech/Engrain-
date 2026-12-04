import type { UserRole } from "../../generated/prisma/client";

// Un catálogo de funcionalidades planificadas no las convierte en agentes ejecutables.
export const plannedAgents = [
  ['AG-01', 'Extracción documental general', 'Automotriz'],
  ['AG-02', 'Conocimiento vehicular', 'Automotriz'],
  ['AG-03', 'Asistente de diagnóstico', 'Automotriz'],
  ['AG-04', 'Recordatorios de mantenimiento', 'Automotriz'],
  ['AG-05', 'Consistencia del historial', 'Automotriz'],
  ['AG-06', 'Revisión de evidencias de servicio', 'Automotriz'],
  ['AG-07', 'Operaciones del taller', 'Operaciones del taller'],
  ['AG-08', 'Investigación de fuentes vehiculares', 'Automotriz'],
  ['AG-09', 'Asesor de compra vehicular', 'Automotriz'],
  ['AG-10', 'Priorización de reportes', 'Automotriz'],
  ['AG-11', 'Seguimiento de cuentas por cobrar', 'Finanzas e inventario'],
  ['AG-12', 'Asistente de pasaporte digital', 'Automotriz'],
  ['AG-13', 'Recepción asistida', 'Operaciones del taller'],
  ['AG-14', 'Gestión de citas', 'Operaciones del taller'],
  ['AG-15', 'Control de calidad', 'Operaciones del taller'],
  ['AG-16', 'Asistente de compras', 'Finanzas e inventario'],
  ['AG-17', 'Lector de facturas', 'Finanzas e inventario'],
  ['AG-18', 'Conciliación de pagos', 'Finanzas e inventario'],
  ['AG-19', 'Reportes gerenciales', 'Analítica y gobernanza'],
  ['AG-20', 'Validador documental', 'Office AI'],
  ['AG-21', 'Atención al cliente', 'Atención al cliente'],
  ['AG-22', 'Seguimiento posservicio', 'Atención al cliente'],
  ['AG-23', 'Documentos y vencimientos', 'Automotriz'],
  ['AG-24', 'Correo inteligente', 'Office AI'],
  ['AG-25', 'Gestor documental', 'Office AI'],
  ['AG-26', 'Asistente administrativo', 'Office AI'],
  ['AG-27', 'Gestor de aprobaciones', 'Office AI'],
  ['AG-28', 'Conocimiento empresarial', 'Office AI']
] as const;

const ownerVisible = new Set(['AG-01', 'AG-02', 'AG-03', 'AG-04', 'AG-05', 'AG-06', 'AG-08', 'AG-09', 'AG-10', 'AG-12', 'AG-23']);
const mechanicVisible = new Set(['AG-01', 'AG-02', 'AG-03', 'AG-04', 'AG-05', 'AG-06', 'AG-07', 'AG-08', 'AG-10', 'AG-12', 'AG-13', 'AG-14', 'AG-15', 'AG-20', 'AG-21', 'AG-22', 'AG-23']);

export const plannedAgentsFor = (role: UserRole) => plannedAgents
  .filter(([id]) => role === 'SUPER_ADMIN' || role === 'WORKSHOP_ADMIN' || (role === 'VEHICLE_OWNER' && ownerVisible.has(id)) || (role === 'MECHANIC' && mechanicVisible.has(id)))
  .map(([id, name, category]) => ({ id, name, category, status: id === 'AG-05' ? 'AVAILABLE' as const : ['AG-02', 'AG-03', 'AG-04', 'AG-06', 'AG-07', 'AG-08', 'AG-09', 'AG-10', 'AG-12', 'AG-13'].includes(id) ? 'PARTIAL' as const : 'IN_DEVELOPMENT' as const, executable: ['AG-02', 'AG-03', 'AG-04', 'AG-05', 'AG-06', 'AG-07', 'AG-08', 'AG-09', 'AG-10', 'AG-12'].includes(id) }));
