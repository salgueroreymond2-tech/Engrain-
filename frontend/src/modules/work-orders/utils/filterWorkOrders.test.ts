import { describe, expect, it } from 'vitest';
import type { WorkOrder } from '../../../types/workshop';
import { filterWorkOrders } from './filterWorkOrders';

const order = (values: Partial<WorkOrder> & Pick<WorkOrder, 'id' | 'title'>): WorkOrder => ({
  vehicleId: 'vehicle-1',
  workshopId: 'workshop-1',
  createdById: 'user-1',
  status: 'IN_PROGRESS',
  createdAt: '2026-12-03T12:00:00.000Z',
  updatedAt: '2026-12-03T12:00:00.000Z',
  ...values,
});

const orders = [
  order({ id: 'WO-100', title: 'Cambio de aceite', description: 'Vibración al frenar' }),
  order({ id: 'WO-200', title: 'Diagnóstico de batería', status: 'COMPLETED' }),
];

describe('filterWorkOrders', () => {
  it('matches identifiers, titles and descriptions without case sensitivity', () => {
    expect(filterWorkOrders(orders, 'wo-100', 'ALL')).toEqual([orders[0]]);
    expect(filterWorkOrders(orders, 'BATERÍA', 'ALL')).toEqual([orders[1]]);
    expect(filterWorkOrders(orders, 'vibración', 'ALL')).toEqual([orders[0]]);
  });

  it('combines text and status filters and returns all statuses for ALL', () => {
    expect(filterWorkOrders(orders, '', 'COMPLETED')).toEqual([orders[1]]);
    expect(filterWorkOrders(orders, 'diagnóstico', 'IN_PROGRESS')).toEqual([]);
    expect(filterWorkOrders(orders, '', 'ALL')).toEqual(orders);
  });
});
