import { describe, expect, it } from 'vitest';
import { plannedAgents, plannedAgentsFor } from './agent.roadmap';

describe('Catálogo de capacidades planificadas', () => {
  it('mantiene identificadores únicos y expone únicamente agentes implementados como ejecutables', () => {
    expect(plannedAgents).toHaveLength(28);
    expect(new Set(plannedAgents.map(([id]) => id)).size).toBe(28);
    expect(plannedAgents.map(([id]) => id)).toEqual(Array.from({ length: 28 }, (_, i) => `AG-${String(i + 1).padStart(2, '0')}`));
    expect(plannedAgentsFor('SUPER_ADMIN').filter((agent) => agent.executable).map((agent) => agent.id)).toEqual(['AG-02', 'AG-03', 'AG-04', 'AG-05', 'AG-06', 'AG-07', 'AG-08', 'AG-09', 'AG-10', 'AG-12']);
    expect(plannedAgentsFor('SUPER_ADMIN').filter((agent) => agent.executable)).toHaveLength(10);
    expect(plannedAgentsFor('SUPER_ADMIN').filter((agent) => !agent.executable).every((agent) => agent.status !== 'AVAILABLE')).toBe(true);
  });

  it('no muestra capacidades de oficina al propietario', () => {
    expect(plannedAgentsFor('VEHICLE_OWNER').map((agent) => agent.id)).toContain('AG-23');
    expect(plannedAgentsFor('VEHICLE_OWNER').find((agent) => agent.id === 'AG-09')?.executable).toBe(true);
    expect(plannedAgentsFor('MECHANIC').find((agent) => agent.id === 'AG-07')?.executable).toBe(true);
    expect(plannedAgentsFor('VEHICLE_OWNER').map((agent) => agent.id)).not.toContain('AG-11');
    expect(plannedAgentsFor('MECHANIC').map((agent) => agent.id)).not.toContain('AG-18');
    expect(plannedAgentsFor('SALES_AGENT')).toEqual([]);
  });
});
