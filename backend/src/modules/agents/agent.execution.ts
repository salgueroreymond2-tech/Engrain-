import { randomUUID } from 'node:crypto';
import type { UserRole } from '@prisma/client';
import { AppError } from '../../shared/errors/app-error';
import { writeAudit } from '../../shared/services/audit.service';
import { vehicleHistoryCoverageService } from '../history-coverage/history-coverage.service';
import { plannedAgentsFor } from './agent.roadmap';
import { getAuthorizedDiagnostics } from './agent.diagnostics';
import { getAuthorizedSchedules } from './agent.schedules';
import { agentToolService } from './agent.tools';

type Actor = { id: string; role: UserRole };

/** Ejecuta sólo capacidades que tienen servicio y autorización verificables. */
export const executeAgent = async (agentId: string, input: { vehicleId: string }, actor: Actor, requestId?: string) => {
  if (!plannedAgentsFor(actor.role).some((agent) => agent.id === agentId)) {
    throw new AppError(404, 'AGENT_NOT_FOUND', 'El agente no está disponible para este usuario.');
  }
  if (agentId !== 'AG-08' && agentId !== 'AG-05' && agentId !== 'AG-04' && agentId !== 'AG-03') {
    throw new AppError(501, 'AGENT_NOT_IMPLEMENTED', 'Este agente aún está en desarrollo.');
  }

  const startedAt = Date.now();
  if (agentId === 'AG-08') {
    const study = await agentToolService.execute('vehicle-research', 'getOfficialVehicleStudy', {}, { actor, vehicleId: input.vehicleId, question: 'Consultar estudio vehicular guardado' });
    const isSimulated = Boolean(study.result && typeof study.result === 'object' && 'isSimulated' in study.result && study.result.isSimulated)
      || study.sources.some((source) => source.metadata?.isSimulated === true);
    const executionId = randomUUID();
    await writeAudit({ actorUserId: actor.id, vehicleId: input.vehicleId, action: 'AI_ANALYSIS_REQUESTED', entityType: 'AgentExecution', entityId: executionId, requestId,
      metadata: { agentId, version: '1.0', provider: 'deterministic', durationMs: Date.now() - startedAt, isSimulated } });
    return { agentId, executionId, status: 'COMPLETED' as const, isSimulated, requiresApproval: false,
      data: study.result, sources: study.sources,
      warnings: ['Sólo se consultó el estudio guardado en Engrain; esta ejecución no realiza consultas institucionales.', 'Una fuente pendiente o sin datos no demuestra ausencia de multas, gravámenes ni otros registros.', ...(isSimulated ? ['El estudio incluye contenido simulado.'] : [])],
      createdAt: new Date().toISOString() };
  }
  if (agentId === 'AG-04') {
    const { schedules, truncated, isSimulated } = await getAuthorizedSchedules(input.vehicleId, actor);
    const executionId = randomUUID();
    await writeAudit({ actorUserId: actor.id, vehicleId: input.vehicleId, action: 'AI_ANALYSIS_REQUESTED', entityType: 'AgentExecution', entityId: executionId, requestId,
      metadata: { agentId, version: '1.0', provider: 'deterministic', durationMs: Date.now() - startedAt, isSimulated } });
    return { agentId, executionId, status: 'COMPLETED' as const, isSimulated, requiresApproval: false,
      data: { schedules, truncated },
      warnings: ['Sólo se consultaron programaciones guardadas. No se envían recordatorios automáticos.', 'Una programación no confirma que se haya realizado el mantenimiento.', ...(truncated ? ['Se muestran sólo las primeras 200 programaciones.'] : [])],
      sources: schedules.map((schedule) => ({ sourceEntityType: 'MaintenanceSchedule', sourceEntityId: schedule.id })), createdAt: new Date().toISOString() };
  }
  if (agentId === 'AG-03') {
    const { scans, excludedSimulated, totalReal, truncated, isSimulated } = await getAuthorizedDiagnostics(input.vehicleId, actor);
    const executionId = randomUUID();
    await writeAudit({ actorUserId: actor.id, vehicleId: input.vehicleId, action: 'AI_ANALYSIS_REQUESTED', entityType: 'AgentExecution', entityId: executionId, requestId,
      metadata: { agentId, version: '1.0', provider: 'deterministic', durationMs: Date.now() - startedAt, excludedSimulated, isSimulated } });
    return { agentId, executionId, status: 'COMPLETED' as const, isSimulated, requiresApproval: false,
      data: { scans, excludedSimulated, totalReal, truncated },
      warnings: ['Los registros y códigos no constituyen un diagnóstico mecánico ni certifican seguridad.', 'La ausencia de escaneos no demuestra ausencia de fallas.', ...(isSimulated ? ['El vehículo está marcado como simulado; no se presenta como resultado real.'] : []), ...(excludedSimulated ? ['Los escaneos simulados se excluyeron del resultado real.'] : []), ...(truncated ? ['Se muestran sólo los 12 escaneos reales más recientes.'] : []), ...(scans.some((scan) => scan.codesTruncated) ? ['Algunos escaneos muestran sólo sus primeros 20 códigos.'] : [])],
      sources: scans.map((scan) => ({ sourceEntityType: 'DiagnosticScan', sourceEntityId: scan.id, scannedAt: scan.scannedAt })), createdAt: new Date().toISOString() };
  }
  // analyze vuelve a verificar la autorización del vehículo antes de consultar su historial.
  const analysis = await vehicleHistoryCoverageService.analyze(input.vehicleId, actor);
  const executionId = randomUUID();
  await writeAudit({
    actorUserId: actor.id, vehicleId: input.vehicleId, action: 'AI_ANALYSIS_REQUESTED',
    entityType: 'AgentExecution', entityId: executionId, requestId,
    metadata: { agentId, version: '1.0', provider: 'deterministic', durationMs: Date.now() - startedAt, isSimulated: analysis.isSimulated }
  });

  return {
    agentId, executionId, status: 'COMPLETED' as const, isSimulated: analysis.isSimulated,
    requiresApproval: false, data: {
      status: analysis.status, historyAvailability: analysis.historyAvailability,
      inconsistencies: analysis.inconsistencies, missingDocumentation: analysis.missingDocumentation,
      calculationMethod: analysis.calculationMethod
    },
    warnings: analysis.limitations, sources: analysis.dataSources, createdAt: new Date().toISOString()
  };
};
