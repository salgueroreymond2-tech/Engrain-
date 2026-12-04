import { apiClient } from '../lib/api-client';
import { isExplicitDemoMode } from '../lib/demo-mode';
import { Workshop, WorkshopMember } from '../types/workshop';
import { MOCK_WORKSHOPS, MOCK_WORKSHOP_MEMBERS } from './mockAdapters';

let localWorkshop = { ...MOCK_WORKSHOPS[0] };
let localMembers = [...MOCK_WORKSHOP_MEMBERS];

export const workshopService = {
  async getWorkshops(): Promise<Workshop[]> {
    if (isExplicitDemoMode()) return [localWorkshop];
    return apiClient<Workshop[]>('/workshops');
  },
  async getWorkshopById(id: string): Promise<Workshop> {
    if (isExplicitDemoMode()) {
      if (localWorkshop.id !== id) throw new Error('El taller de demostración no existe.');
      return localWorkshop;
    }
    return apiClient<Workshop>(`/workshops/${id}`);
  },
  async updateWorkshop(id: string, updates: Partial<Workshop>): Promise<Workshop> {
    if (isExplicitDemoMode()) {
      if (localWorkshop.id !== id) throw new Error('El taller de demostración no existe.');
      localWorkshop = { ...localWorkshop, ...updates, updatedAt: new Date().toISOString() };
      return localWorkshop;
    }
    return apiClient<Workshop>(`/workshops/${id}`, { method: 'PATCH', body: JSON.stringify(updates) });
  },
  async getMembers(workshopId: string): Promise<WorkshopMember[]> {
    if (isExplicitDemoMode()) return localMembers.filter((member) => member.workshopId === workshopId);
    return apiClient<WorkshopMember[]>(`/workshops/${workshopId}/members`);
  },
  async addMember(workshopId: string, member: Partial<WorkshopMember>): Promise<WorkshopMember> {
    if (isExplicitDemoMode()) {
      if (localWorkshop.id !== workshopId) throw new Error('El taller de demostración no existe.');
      const newMember: WorkshopMember = { id: `mem-${Date.now()}`, workshopId, userId: `usr-${Date.now()}`, name: member.name || 'Técnico de ejemplo', email: member.email || '', role: member.role || 'TECHNICIAN', specialty: member.specialty, active: true, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
      localMembers = [...localMembers, newMember];
      return newMember;
    }
    return apiClient<WorkshopMember>(`/workshops/${workshopId}/members`, { method: 'POST', body: JSON.stringify(member) });
  },
};
