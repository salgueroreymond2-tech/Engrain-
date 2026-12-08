export type AdminOverview = {
  generatedAt: string;
  metrics: {
    users: { total: number; active: number; inactive: number };
    organizations: { total: number; workshops: { total: number; active: number } };
    vehicles: { total: number; real: number; simulated: number };
    workOrders: { total: number; completed: number };
    maintenanceRecords: number;
    ai: { loggedExecutions: number; failedExecutions: number; registeredAgents: number; plannedAgents: number };
    workflows: { catalogEntries: number; verifiedExecutions: number; evidenceAvailable: boolean };
  };
  latestActivity: Array<{ id: string; action: string; resourceType: string; occurredAt: string; requestId?: string | null; actorName: string }>;
};

export type PageResult<T> = { items: T[]; pagination: { page: number; limit: number; total: number; pages: number } };
export type AdminUser = {
  id: string; name: string; email: string; role: string; isActive: boolean; createdAt: string; updatedAt: string;
  organizationMemberships: Array<{ role: string; status: string; organization: { id: string; name: string; type: string } }>;
};
export type AdminOrganization = {
  id: string; name: string; type: string; isActive: boolean; createdAt: string;
  workshop: { id: string; name: string; isActive: boolean } | null;
  _count: { members: number; workOrders: number; maintenanceRecords: number };
};

export type AdminOrganizationMember = {
  id: string; role: string; status: 'ACTIVE' | 'INVITED' | 'SUSPENDED'; joinedAt: string; createdAt: string;
  user: { id: string; name: string; email: string; role: string; isActive: boolean };
};
