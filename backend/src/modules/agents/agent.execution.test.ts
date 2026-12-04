import { beforeEach, describe, expect, it, vi } from 'vitest';

const { analyze, audit, getDiagnostics, getSchedules, executeTool } = vi.hoisted(() => ({ analyze: vi.fn(), audit: vi.fn(), getDiagnostics: vi.fn(), getSchedules: vi.fn(), executeTool: vi.fn() }));
vi.mock('../history-coverage/history-coverage.service', () => ({ vehicleHistoryCoverageService: { analyze } }));
vi.mock('../../shared/services/audit.service', () => ({ writeAudit: audit }));
vi.mock('./agent.diagnostics', () => ({ getAuthorizedDiagnostics: getDiagnostics }));
vi.mock('./agent.schedules', () => ({ getAuthorizedSchedules: getSchedules }));
vi.mock('./agent.tools', () => ({ agentToolService: { execute: executeTool } }));
import { executeAgent } from './agent.execution';
import { agentExecutionParamsSchema, agentExecutionSchema } from './agent.schemas';

const actor = { id: 'user-1', role: 'VEHICLE_OWNER' as const };
const vehicleId = `c${'a'.repeat(24)}`;

describe('Ejecución de AG-05', () => {
  beforeEach(() => { vi.resetAllMocks(); audit.mockResolvedValue({}); });

  it('usa el análisis autorizado, respeta simulación y registra la ejecución', async () => {
    analyze.mockResolvedValue({ status: 'UNKNOWN_HISTORY', historyAvailability: { state: 'UNKNOWN_HISTORY' }, inconsistencies: [], missingDocumentation: [], isSimulated: true, calculationMethod: 'TEST', limitations: ['Sin registros'], dataSources: [] });
    const result = await executeAgent('AG-05', { vehicleId }, actor, 'request-1');
    expect(analyze).toHaveBeenCalledWith(vehicleId, actor);
    expect(result).toMatchObject({ agentId: 'AG-05', isSimulated: true, data: { status: 'UNKNOWN_HISTORY' } });
    expect(audit).toHaveBeenCalledWith(expect.objectContaining({ actorUserId: actor.id, vehicleId, entityType: 'AgentExecution' }));
  });

  it('propaga rechazos de acceso sin devolver datos ni registrar éxito', async () => {
    analyze.mockRejectedValue(new Error('no autorizado'));
    await expect(executeAgent('AG-05', { vehicleId }, actor)).rejects.toThrow('no autorizado');
    expect(audit).not.toHaveBeenCalled();
  });

  it('rechaza agentes no autorizados, pendientes e entradas inválidas', async () => {
    await expect(executeAgent('AG-11', { vehicleId }, actor)).rejects.toMatchObject({ code: 'AGENT_NOT_FOUND' });
    await expect(executeAgent('AG-01', { vehicleId }, actor)).rejects.toMatchObject({ code: 'AGENT_NOT_IMPLEMENTED' });
    expect(agentExecutionParamsSchema.safeParse({ id: 'AG-xxx' }).success).toBe(false);
    expect(agentExecutionSchema.safeParse({ vehicleId: 'invalid', arbitrary: true }).success).toBe(false);
    expect(analyze).not.toHaveBeenCalled();
  });

  it('AG-04 consulta programaciones autorizadas sin enviar recordatorios ni modificar mantenimientos', async () => {
    getSchedules.mockResolvedValue({ schedules: [{ id: 'schedule-1', title: 'Aceite' }], truncated: false, isSimulated: false });
    const result = await executeAgent('AG-04', { vehicleId }, actor);
    expect(result).toMatchObject({ agentId: 'AG-04', data: { schedules: [{ id: 'schedule-1' }] }, sources: [{ sourceEntityId: 'schedule-1' }] });
    expect(result.warnings.join(' ')).toContain('No se envían recordatorios automáticos');
    expect(getSchedules).toHaveBeenCalledWith(vehicleId, actor);
    expect(audit).toHaveBeenCalledOnce();
  });

  it('AG-08 devuelve el estudio autorizado y no afirma consultar instituciones', async () => {
    executeTool.mockResolvedValue({ result: { available: false, status: 'NO_STUDY' }, sources: [] });
    const result = await executeAgent('AG-08', { vehicleId }, actor);
    expect(result).toMatchObject({ agentId: 'AG-08', data: { available: false, status: 'NO_STUDY' }, isSimulated: false });
    expect(result.warnings.join(' ')).toContain('no realiza consultas institucionales');
    expect(executeTool).toHaveBeenCalledWith('vehicle-research', 'getOfficialVehicleStudy', {}, expect.objectContaining({ actor, vehicleId }));
    executeTool.mockRejectedValueOnce(new Error('sin acceso'));
    await expect(executeAgent('AG-08', { vehicleId }, actor)).rejects.toThrow('sin acceso');
    expect(audit).toHaveBeenCalledOnce();
  });

  it('AG-08 identifica secciones simuladas aunque el estudio no lo esté', async () => {
    executeTool.mockResolvedValue({ result: { available: true, isSimulated: false }, sources: [{ sourceEntityId: 'section', metadata: { isSimulated: true } }] });
    const result = await executeAgent('AG-08', { vehicleId }, actor);
    expect(result.isSimulated).toBe(true);
    expect(result.warnings.join(' ')).toContain('contenido simulado');
  });

  it('AG-03 excluye diagnósticos simulados de resultados y fuentes reales', async () => {
    getDiagnostics.mockResolvedValue({ scans: [{ id: 'real', scannedAt: '2026-11-24T00:00:00.000Z' }], totalReal: 1, truncated: false, excludedSimulated: 1, isSimulated: false });
    const result = await executeAgent('AG-03', { vehicleId }, actor);
    expect(result).toMatchObject({ isSimulated: false, data: { scans: [{ id: 'real' }], excludedSimulated: 1 }, sources: [{ sourceEntityId: 'real' }] });
    expect(getDiagnostics).toHaveBeenCalledWith(vehicleId, actor);
    expect(audit).toHaveBeenCalledOnce();
  });
});
