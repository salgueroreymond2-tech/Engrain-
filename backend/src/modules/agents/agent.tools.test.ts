import { beforeEach, describe, expect, it, vi } from 'vitest';

const { findMembers, findOrganization, findOrders, countOrders } = vi.hoisted(() => ({ findMembers: vi.fn(), findOrganization: vi.fn(), findOrders: vi.fn(), countOrders: vi.fn() }));
vi.mock('../../lib/prisma', () => ({ prisma: { organizationMember: { findMany: findMembers }, organization: { findFirst: findOrganization }, workOrder: { findMany: findOrders, count: countOrders } } }));

import { AgentToolService } from './agent.tools';

const service = new AgentToolService();
const organizationId = `c${'b'.repeat(24)}`;

describe('Herramienta de órdenes del taller AG-07', () => {
  beforeEach(() => { vi.resetAllMocks(); });

  it('filtra por la organización activa autorizada y calcula antigüedad para revisión', async () => {
    findMembers.mockResolvedValue([{ organizationId }]);
    findOrganization.mockResolvedValue({ id: organizationId, name: 'Taller Norte' });
    countOrders.mockResolvedValueOnce(140).mockResolvedValueOnce(24).mockResolvedValueOnce(6);
    findOrders.mockResolvedValue([{ id: 'order-1', reference: 'OT-001', title: 'Revisión', status: 'IN_PROGRESS', openedAt: new Date(Date.now() - 9 * 86_400_000), closedAt: null }]);
    const result = await service.execute('workshop-assistant', 'getWorkshopOrders', {}, { actor: { id: 'mechanic-1', role: 'MECHANIC' }, organizationId, question: 'Consultar órdenes' });
    expect(findOrders).toHaveBeenCalledWith(expect.objectContaining({ where: { organizationId }, take: 100 }));
    expect(result.result).toMatchObject({ organizationId, count: 140, sampleCount: 1, truncated: true, openCount: 24, overdueReviewCount: 6, orders: [{ id: 'order-1', isOpen: true, overdueForReview: true }] });
  });

  it('no consulta órdenes de una organización ajena al taller del usuario', async () => {
    findMembers.mockResolvedValue([]);
    await expect(service.execute('workshop-assistant', 'getWorkshopOrders', {}, { actor: { id: 'mechanic-1', role: 'MECHANIC' }, organizationId, question: 'Consultar órdenes' })).rejects.toMatchObject({ code: 'ORGANIZATION_NOT_FOUND' });
    expect(findOrganization).not.toHaveBeenCalled();
    expect(findOrders).not.toHaveBeenCalled();
  });
});
