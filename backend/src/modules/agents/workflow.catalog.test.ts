import { describe, expect, it } from 'vitest';
import { workflowCatalog } from './workflow.catalog';
import { plannedAgents } from './agent.roadmap';

describe('Catálogo de workflows', () => {
  it('identifica los once procesos sin presentarlos como activos', () => {
    expect(workflowCatalog.map(({ id }) => id)).toEqual(Array.from({ length: 11 }, (_, i) => `WF-${String(i + 1).padStart(2, '0')}`));
    const agentIds = new Set<string>(plannedAgents.map(([id]) => id));
    expect(workflowCatalog.every(({ agentId, executable, status }) => agentIds.has(agentId) && !executable && status === 'IN_DEVELOPMENT')).toBe(true);
  });
});
