import type { WorkOrder, WorkOrderStatus } from '../../../types/workshop';

export type WorkOrderStatusFilter = WorkOrderStatus | 'ALL';

export const filterWorkOrders = (
  orders: WorkOrder[],
  searchTerm: string,
  statusFilter: WorkOrderStatusFilter,
): WorkOrder[] => {
  const normalizedSearch = searchTerm.toLowerCase();

  return orders.filter((order) => {
    const matchesSearch =
      order.id.toLowerCase().includes(normalizedSearch) ||
      order.title.toLowerCase().includes(normalizedSearch) ||
      order.description?.toLowerCase().includes(normalizedSearch);
    const matchesStatus = statusFilter === 'ALL' || order.status === statusFilter;
    return matchesSearch && matchesStatus;
  });
};
