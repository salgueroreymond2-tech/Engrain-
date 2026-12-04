import { apiClient } from '../lib/api-client';
import { Maintenance, MaintenanceCategory, MaintenancePart, MaintenanceResponsibleType } from '../types/maintenance';
import { MOCK_MAINTENANCES } from './mockAdapters';
import { isExplicitDemoMode } from '../lib/demo-mode';

let localMaintenances = [...MOCK_MAINTENANCES];

export interface ManualMaintenanceInput {
  vehicleId: string;
  title: string;
  category: MaintenanceCategory;
  description?: string;
  performedAt: string;
  mileageKm?: number;
  responsibleType: MaintenanceResponsibleType;
  responsibleLabel?: string;
  laborCostCents?: number | null;
  currency?: 'CRC' | 'USD' | null;
  correctionReason?: string;
  parts: Array<Omit<MaintenancePart, 'id'>>;
  evidenceFiles: File[];
  nextDueDate?: string;
  nextDueMileageKm?: number;
  nextNotes?: string;
}

const uploadManualEvidence = async (vehicleId: string, file: File): Promise<{ id: string }> => {
  if (file.size < 1 || file.size > 10 * 1024 * 1024) throw new Error('Cada archivo debe pesar como máximo 10 MB.');
  const isImage = ['image/jpeg', 'image/png', 'image/webp'].includes(file.type);
  if (!isImage && file.type !== 'application/pdf') throw new Error('Adjunta imágenes JPG, PNG o WebP, o documentos PDF.');
  const response = await apiClient<{ evidence: { id: string } }>(`/vehicles/${vehicleId}/evidences`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/octet-stream',
      'X-Evidence-Filename': encodeURIComponent(file.name),
      'X-Evidence-Mime-Type': file.type,
      'X-Evidence-Type': isImage ? 'IMAGE' : 'PDF',
    },
    body: await file.arrayBuffer(),
  });
  return response.evidence;
};

const persistManualMaintenance = async (input: ManualMaintenanceInput, originalId?: string): Promise<Maintenance> => {
  if (input.evidenceFiles.length > 12) throw new Error('Puedes adjuntar hasta 12 archivos por registro.');
  const evidenceIds: string[] = [];
  for (const file of input.evidenceFiles) evidenceIds.push((await uploadManualEvidence(input.vehicleId, file)).id);

  if (originalId) {
    const correction = await apiClient<{ maintenance: { id: string } }>(`/maintenance-records/${originalId}/corrections`, {
      method: 'POST',
      body: JSON.stringify({
        correctionReason: input.correctionReason ?? 'Corrección solicitada por el propietario para actualizar datos del mantenimiento.',
        title: input.title,
        category: input.category,
        description: input.description,
        performedAt: input.performedAt,
        mileageKm: input.mileageKm,
        responsibleType: input.responsibleType,
        responsibleLabel: input.responsibleLabel,
        laborCostCents: input.laborCostCents,
        currency: input.currency,
        evidenceIds,
        parts: input.parts,
      }),
    });
    await apiClient(`/maintenance-records/${correction.maintenance.id}/finalize`, { method: 'POST' });
    return apiClient<Maintenance>(`/maintenances/${correction.maintenance.id}`);
  }

  const created = await apiClient<{ maintenance: { id: string } }>(`/vehicles/${input.vehicleId}/maintenance-records`, {
    method: 'POST',
    body: JSON.stringify({
      title: input.title,
      category: input.category,
      description: input.description,
      performedAt: input.performedAt,
      mileageKm: input.mileageKm,
      responsibleType: input.responsibleType,
      responsibleLabel: input.responsibleLabel,
      laborCostCents: input.laborCostCents,
      currency: input.currency,
      recordSource: 'OWNER_DECLARED',
      evidenceIds,
      parts: input.parts,
    }),
  });
  await apiClient(`/maintenance-records/${created.maintenance.id}/finalize`, { method: 'POST' });
  const saved = await apiClient<Maintenance>(`/maintenances/${created.maintenance.id}`);

  if (input.nextDueDate || input.nextDueMileageKm !== undefined) {
    try {
      await apiClient('/maintenances', {
        method: 'POST',
        body: JSON.stringify({
          vehicleId: input.vehicleId,
          title: `Próximo mantenimiento: ${input.title}`,
          description: input.nextNotes,
          dueDate: input.nextDueDate ? new Date(`${input.nextDueDate}T12:00:00`).toISOString() : undefined,
          mileageKm: input.nextDueMileageKm,
          status: 'SCHEDULED',
        }),
      });
    } catch {
      return { ...saved, scheduleWarning: 'El mantenimiento se guardó, pero no se pudo crear el recordatorio estimado.' };
    }
  }
  return saved;
};

export const maintenanceService = {
  async getMaintenances(vehicleId?: string): Promise<Maintenance[]> {
    if (isExplicitDemoMode()) {
      if (vehicleId) {
        return localMaintenances.filter((m) => m.vehicleId === vehicleId);
      }
      return localMaintenances;
    }

    try {
      return await apiClient<Maintenance[]>('/maintenances', {
        params: vehicleId ? { vehicleId } : undefined,
      });
    } catch (err: any) {
      // Sin fallback silencioso en modo real
      throw err;
    }
  },

  async getMaintenanceById(id: string): Promise<Maintenance> {
    if (isExplicitDemoMode()) {
      const found = localMaintenances.find((m) => m.id === id);
      if (found) return found;
      throw new Error('Mantenimiento no encontrado');
    }

    try {
      return await apiClient<Maintenance>(`/maintenances/${id}`);
    } catch (err: any) {
      throw err;
    }
  },

  async createMaintenance(input: Partial<Maintenance>): Promise<Maintenance> {
    if (isExplicitDemoMode()) {
      const newMnt: Maintenance = {
        id: `mnt-${Math.floor(200 + Math.random() * 800)}`,
        vehicleId: input.vehicleId || 'veh-001',
        createdById: 'usr-tech-1',
        status: input.status || 'SCHEDULED',
        title: input.title || 'Servicio de Mantenimiento',
        description: input.description,
        dueDate: input.dueDate,
        completedAt: input.completedAt,
        mileageKm: input.mileageKm,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      localMaintenances = [newMnt, ...localMaintenances];
      return newMnt;
    }

    try {
      return await apiClient<Maintenance>('/maintenances', {
        method: 'POST',
        body: JSON.stringify(input),
      });
    } catch (err: any) {
      throw err;
    }
  },

  async createManualMaintenance(input: ManualMaintenanceInput): Promise<Maintenance> {
    if (isExplicitDemoMode()) {
      if (input.evidenceFiles.length) throw new Error('La demostración no puede cargar documentos privados.');
      const saved = await this.createMaintenance({
        vehicleId: input.vehicleId,
        title: input.title,
        category: input.category,
        description: input.description,
        completedAt: input.performedAt,
        mileageKm: input.mileageKm,
        status: 'COMPLETED',
        recordSource: 'OWNER_DECLARED',
        responsibleType: input.responsibleType,
        responsibleLabel: input.responsibleLabel,
        laborCostCents: input.laborCostCents,
        currency: input.currency,
        parts: input.parts,
      } as Partial<Maintenance>);
      if (input.nextDueDate || input.nextDueMileageKm !== undefined) {
        await this.createMaintenance({ vehicleId: input.vehicleId, title: `Próximo mantenimiento: ${input.title}`, description: input.nextNotes, dueDate: input.nextDueDate, mileageKm: input.nextDueMileageKm, status: 'SCHEDULED' });
      }
      return saved;
    }
    return persistManualMaintenance(input);
  },

  async correctManualMaintenance(id: string, input: ManualMaintenanceInput): Promise<Maintenance> {
    if (isExplicitDemoMode()) return this.updateMaintenance(id, {
      title: input.title,
      category: input.category,
      description: input.description,
      completedAt: input.performedAt,
      mileageKm: input.mileageKm,
      responsibleType: input.responsibleType,
      responsibleLabel: input.responsibleLabel,
      laborCostCents: input.laborCostCents,
      currency: input.currency,
      parts: input.parts,
    } as Partial<Maintenance>);
    return persistManualMaintenance(input, id);
  },

  async getEvidenceLink(id: string): Promise<{ url: string; expiresAt: string }> {
    return apiClient<{ url: string; expiresAt: string }>(`/evidences/${id}/link`);
  },

  async updateMaintenance(id: string, updates: Partial<Maintenance>): Promise<Maintenance> {
    if (isExplicitDemoMode()) {
      const idx = localMaintenances.findIndex((m) => m.id === id);
      if (idx !== -1) {
        const updated = {
          ...localMaintenances[idx],
          ...updates,
          updatedAt: new Date().toISOString(),
        };
        localMaintenances[idx] = updated;
        return updated;
      }
      throw new Error('Mantenimiento no encontrado');
    }

    try {
      return await apiClient<Maintenance>(`/maintenances/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
    } catch (err: any) {
      throw err;
    }
  },

  async deleteMaintenance(id: string): Promise<void> {
    if (isExplicitDemoMode()) {
      localMaintenances = localMaintenances.filter((m) => m.id !== id);
      return;
    }

    try {
      await apiClient<void>(`/maintenances/${id}`, {
        method: 'DELETE',
      });
    } catch (err: any) {
      throw err;
    }
  },

  async notifyReminder(id: string): Promise<{ created: boolean; status: string; reason: string }> {
    if (isExplicitDemoMode()) {
      throw new Error('Las notificaciones preventivas requieren el backend activo.');
    }
    return apiClient(`/maintenances/${id}/reminder-notification`, { method: 'POST' });
  },
};
