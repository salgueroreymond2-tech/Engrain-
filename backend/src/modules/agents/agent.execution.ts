import { randomUUID } from 'node:crypto';
import type { UserRole } from "../../generated/prisma/client";
import { AppError } from '../../shared/errors/app-error';
import { writeAudit } from '../../shared/services/audit.service';
import { vehicleHistoryCoverageService } from '../history-coverage/history-coverage.service';
import { plannedAgentsFor } from './agent.roadmap';
import { getAuthorizedDiagnostics } from './agent.diagnostics';
import { getAuthorizedSchedules } from './agent.schedules';
import { agentToolService } from './agent.tools';
import { promptInjectionSignals } from '../rag/text-extraction.service';

type Actor = { id: string; role: UserRole };
type ExecutionInput = { vehicleId?: string; organizationId?: string; question?: string };

const asRecord = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const isSimulatedValue = (value: unknown): boolean => Array.isArray(value)
  ? value.some(isSimulatedValue)
  : Boolean(value && typeof value === 'object' && Object.entries(value as Record<string, unknown>).some(([key, item]) => key === 'isSimulated' ? item === true : isSimulatedValue(item)));

const finishReadOnlyExecution = async (input: {
  agentId: string; actor: Actor; vehicleId?: string; organizationId?: string; requestId?: string; startedAt: number; data: unknown;
  sources: Array<{ sourceEntityType?: string; sourceEntityId?: string; title?: string; excerpt?: string; metadata?: Record<string, unknown> }>;
  warnings: string[]; provider?: string;
}) => {
  const isSimulated = isSimulatedValue(input.data) || input.sources.some((item) => item.metadata?.isSimulated === true);
  const sources = input.sources.slice(0, 30);
  const warnings = input.sources.length > sources.length ? [...input.warnings, 'Se muestran como máximo 30 referencias de fuente; los conteos reflejan el resultado autorizado completo.'] : input.warnings;
  const executionId = randomUUID();
  await writeAudit({
    actorUserId: input.actor.id, ...(input.vehicleId ? { vehicleId: input.vehicleId } : {}), ...(input.organizationId ? { organizationId: input.organizationId } : {}), action: 'AI_ANALYSIS_REQUESTED', entityType: 'AgentExecution', entityId: executionId, requestId: input.requestId,
    metadata: { agentId: input.agentId, version: '1.0', provider: input.provider ?? 'LOCAL_EVIDENCE', durationMs: Date.now() - input.startedAt, sourceCount: input.sources.length, returnedSourceCount: sources.length, isSimulated }
  });
  return { agentId: input.agentId, executionId, status: 'COMPLETED' as const, provider: input.provider ?? 'LOCAL_EVIDENCE', isSimulated, requiresApproval: false, data: input.data, sources, warnings, createdAt: new Date().toISOString() };
};

/** Ejecuta sólo capacidades que tienen servicio y autorización verificables. */
export const executeAgent = async (agentId: string, input: ExecutionInput, actor: Actor, requestId?: string) => {
  if (!plannedAgentsFor(actor.role).some((agent) => agent.id === agentId)) {
    throw new AppError(404, 'AGENT_NOT_FOUND', 'El agente no está disponible para este usuario.');
  }
  if (!['AG-02', 'AG-03', 'AG-04', 'AG-05', 'AG-06', 'AG-07', 'AG-08', 'AG-09', 'AG-10', 'AG-12'].includes(agentId)) {
    throw new AppError(501, 'AGENT_NOT_IMPLEMENTED', 'Este agente aún está en desarrollo.');
  }
  if (agentId === 'AG-07') {
    if (input.vehicleId || input.question) throw new AppError(422, 'INVALID_AGENT_CONTEXT', 'AG-07 requiere el contexto del taller, no un vehículo ni una pregunta libre.');
  } else if (!input.vehicleId || input.organizationId) {
    throw new AppError(422, 'INVALID_AGENT_CONTEXT', 'Este agente requiere un vehículo autorizado y no acepta un taller como contexto.');
  }
  if (input.question !== undefined && agentId !== 'AG-02') {
    throw new AppError(422, 'AGENT_QUESTION_NOT_SUPPORTED', 'El campo question sólo está disponible para AG-02.');
  }

  const startedAt = Date.now();
  if (agentId === 'AG-07') {
    const workshop = await agentToolService.execute('workshop-assistant', 'getWorkshopOrders', {}, { actor, organizationId: input.organizationId, question: 'Resumen de órdenes del taller autorizado.' });
    const result = asRecord(workshop.result);
    return finishReadOnlyExecution({ agentId, actor, organizationId: typeof result.organizationId === 'string' ? result.organizationId : input.organizationId, requestId, startedAt,
      data: result, sources: workshop.sources,
      warnings: ['El resumen sólo consulta órdenes de una organización de taller con membresía activa.', 'Las órdenes abiertas por más de siete días se señalan para revisión; no se cierran ni se asignan automáticamente.']
    });
  }
  const vehicleId = input.vehicleId;
  if (!vehicleId) throw new AppError(422, 'VEHICLE_REQUIRED', 'Este agente necesita un vehículo autorizado.');
  const toolContext = { actor, vehicleId, question: input.question?.trim() || 'Resumen de los registros autorizados disponibles para este vehículo.' };
  if (agentId === 'AG-02') {
    const question = input.question?.trim() || 'conocimiento técnico vehicular autorizado';
    if (promptInjectionSignals(question).length) throw new AppError(422, 'AI_PROMPT_INJECTION_BLOCKED', 'La consulta contiene instrucciones no confiables y no se procesó.');
    const knowledge = await agentToolService.execute('vehicle-knowledge-assistant', 'retrieveAutomotiveKnowledge', {}, { ...toolContext, question });
    const result = asRecord(knowledge.result);
    const retrievedSources = Array.isArray(result.sources) ? result.sources.length : knowledge.sources.length;
    return finishReadOnlyExecution({ agentId, actor, vehicleId, requestId, startedAt,
      data: { retrievalStrategy: result.retrievalStrategy ?? 'AUTHORIZED_RAG', resultCount: retrievedSources, filteredChunkCount: result.filteredChunkCount ?? 0 },
      sources: knowledge.sources,
      warnings: ['La consulta usa conocimiento Engrain autorizado y recuperación local; no demuestra que se consultó una institución externa.', 'El texto recuperado no se ejecuta como instrucción.']
    });
  }
  if (agentId === 'AG-06') {
    const evidence = await agentToolService.execute('evidence-reviewer', 'getVehicleDocuments', {}, toolContext);
    const result = asRecord(evidence.result);
    const documents = Array.isArray(result.documents) ? result.documents.map(asRecord) : [];
    const byType = documents.reduce<Record<string, number>>((counts, item) => { const key = typeof item.type === 'string' ? item.type : 'UNKNOWN'; counts[key] = (counts[key] ?? 0) + 1; return counts; }, {});
    const byMimeType = documents.reduce<Record<string, number>>((counts, item) => { const key = typeof item.mimeType === 'string' ? item.mimeType : 'UNKNOWN'; counts[key] = (counts[key] ?? 0) + 1; return counts; }, {});
    return finishReadOnlyExecution({ agentId, actor, vehicleId, requestId, startedAt,
      data: { evidenceCount: documents.length, byType, byMimeType, binaryContentAccessed: false }, sources: evidence.sources,
      warnings: ['Se revisaron solamente metadatos; no se abrió ni interpretó el archivo.', 'Un hash y un vínculo registrado no certifican autenticidad, emisor ni realización del servicio.']
    });
  }
  if (agentId === 'AG-10') {
    const triage = await agentToolService.execute('vehicle-history', 'getVehicleTriageEvaluations', {}, toolContext);
    const result = asRecord(triage.result);
    const evaluations = Array.isArray(result.evaluations) ? result.evaluations.map(asRecord) : [];
    return finishReadOnlyExecution({ agentId, actor, vehicleId, requestId, startedAt,
      data: {
        evaluationCount: evaluations.length,
        safetyAlertCount: evaluations.filter((item) => item.safetyAlert === true).length,
        pendingHumanReviewCount: evaluations.filter((item) => item.reviewStatus === 'PENDING').length,
        simulatedCount: evaluations.filter((item) => item.isSimulated === true).length
      }, sources: triage.sources,
      warnings: ['Las evaluaciones son señales para revisión humana; no son diagnósticos ni autorizan circular, reparar o remolcar.', 'La ausencia de evaluaciones no demuestra ausencia de fallas.']
    });
  }
  if (agentId === 'AG-12') {
    const requestedTools = ['getVehicleInformation', 'getVehicleHistory', 'getMaintenanceRecords', 'getDiagnosticScans', 'getVehicleHistoryCoverage'] as const;
    const sections: Record<string, unknown> = {};
    const sources: Array<{ sourceEntityType?: string; sourceEntityId?: string; title?: string; excerpt?: string; metadata?: Record<string, unknown> }> = [];
    for (const name of requestedTools) {
      const result = await agentToolService.execute('digital-passport-assistant', name, {}, toolContext);
      sections[name] = result.result;
      sources.push(...result.sources);
    }
    return finishReadOnlyExecution({ agentId, actor, vehicleId, requestId, startedAt,
      data: sections, sources,
      warnings: ['Este es un resumen de registros Engrain que el usuario ya está autorizado a consultar; no crea ni publica un pasaporte.', 'El historial disponible no representa una certificación mecánica ni demuestra eventos externos no registrados.']
    });
  }
  if (agentId === 'AG-09') {
    const requestedTools = ['getVehicleInformation', 'getVehicleHistory', 'getMaintenanceRecords', 'getDiagnosticScans', 'getVehicleHistoryCoverage', 'getVehicleDocuments', 'getOfficialVehicleStudy'] as const;
    const sections: Record<string, unknown> = {};
    const sources: Array<{ sourceEntityType?: string; sourceEntityId?: string; title?: string; excerpt?: string; metadata?: Record<string, unknown> }> = [];
    for (const name of requestedTools) {
      try {
        const result = await agentToolService.execute('vehicle-purchase-advisor', name, {}, toolContext);
        sections[name] = result.result;
        sources.push(...result.sources);
      } catch (error) {
        if (name !== 'getOfficialVehicleStudy' || !(error instanceof AppError) || error.code !== 'VEHICLE_STUDY_NOT_FOUND') throw error;
        sections[name] = { available: false, status: 'NOT_VISIBLE_WITH_CURRENT_ACCESS' };
      }
    }
    const vehicle = asRecord(sections.getVehicleInformation);
    const history = asRecord(sections.getVehicleHistory);
    const maintenance = asRecord(sections.getMaintenanceRecords);
    const diagnostics = asRecord(sections.getDiagnosticScans);
    const evidence = asRecord(sections.getVehicleDocuments);
    const coverage = asRecord(sections.getVehicleHistoryCoverage);
    const study = asRecord(sections.getOfficialVehicleStudy);
    const studySections = Array.isArray(study.sections) ? study.sections.map(asRecord) : [];
    const needsManualReview = studySections.filter((section) => ['MANUAL_REQUIRED', 'SOURCE_UNAVAILABLE', 'NO_ENGRAIN_DATA', 'SIMULATED_ONLY'].includes(String(section.status)));
    return finishReadOnlyExecution({ agentId, actor, vehicleId, requestId, startedAt,
      data: {
        vehicle: { make: vehicle.make, model: vehicle.model, year: vehicle.year, currentMileageKm: vehicle.currentMileageKm },
        historyEventCount: history.count ?? 0, maintenanceRecordCount: maintenance.count ?? 0,
        diagnosticScanCount: diagnostics.count ?? 0, evidenceCount: evidence.count ?? 0,
        historyCoverageStatus: coverage.status ?? asRecord(coverage.historyAvailability).state ?? 'UNKNOWN_HISTORY',
        studyAvailable: study.available === true,
        institutionalSectionsForManualReview: needsManualReview.map((section) => ({ key: section.key, status: section.status }))
      }, sources,
      warnings: ['Esta es una lista de comprobaciones basada únicamente en registros visibles para esta cuenta; no determina si conviene comprar el vehículo.', ...(study.status === 'NOT_VISIBLE_WITH_CURRENT_ACCESS' ? ['El estudio institucional guardado requiere permisos de administración del vehículo y no se incluyó.'] : []), 'No se certifican titularidad, gravámenes, infracciones, condición mecánica ni integridad de los documentos.', 'Los datos de instituciones pueden estar ausentes, vencidos, pendientes de consulta o ser simulados; verifique con la fuente oficial y un profesional independiente.']
    });
  }
  if (agentId === 'AG-08') {
    const study = await agentToolService.execute('vehicle-research', 'getOfficialVehicleStudy', {}, { actor, vehicleId, question: 'Consultar estudio vehicular guardado' });
    const isSimulated = Boolean(study.result && typeof study.result === 'object' && 'isSimulated' in study.result && study.result.isSimulated)
      || study.sources.some((source) => source.metadata?.isSimulated === true);
    const executionId = randomUUID();
    await writeAudit({ actorUserId: actor.id, vehicleId, action: 'AI_ANALYSIS_REQUESTED', entityType: 'AgentExecution', entityId: executionId, requestId,
      metadata: { agentId, version: '1.0', provider: 'deterministic', durationMs: Date.now() - startedAt, isSimulated } });
    return { agentId, executionId, status: 'COMPLETED' as const, isSimulated, requiresApproval: false,
      data: study.result, sources: study.sources,
      warnings: ['Sólo se consultó el estudio guardado en Engrain; esta ejecución no realiza consultas institucionales.', 'Una fuente pendiente o sin datos no demuestra ausencia de multas, gravámenes ni otros registros.', ...(isSimulated ? ['El estudio incluye contenido simulado.'] : [])],
      createdAt: new Date().toISOString() };
  }
  if (agentId === 'AG-04') {
    const { schedules, truncated, isSimulated } = await getAuthorizedSchedules(vehicleId, actor);
    const executionId = randomUUID();
    await writeAudit({ actorUserId: actor.id, vehicleId, action: 'AI_ANALYSIS_REQUESTED', entityType: 'AgentExecution', entityId: executionId, requestId,
      metadata: { agentId, version: '1.0', provider: 'deterministic', durationMs: Date.now() - startedAt, isSimulated } });
    return { agentId, executionId, status: 'COMPLETED' as const, isSimulated, requiresApproval: false,
      data: { schedules, truncated },
      warnings: ['Sólo se consultaron programaciones guardadas. No se envían recordatorios automáticos.', 'Una programación no confirma que se haya realizado el mantenimiento.', ...(truncated ? ['Se muestran sólo las primeras 200 programaciones.'] : [])],
      sources: schedules.map((schedule) => ({ sourceEntityType: 'MaintenanceSchedule', sourceEntityId: schedule.id })), createdAt: new Date().toISOString() };
  }
  if (agentId === 'AG-03') {
    const { scans, excludedSimulated, totalReal, truncated, isSimulated } = await getAuthorizedDiagnostics(vehicleId, actor);
    const executionId = randomUUID();
    await writeAudit({ actorUserId: actor.id, vehicleId, action: 'AI_ANALYSIS_REQUESTED', entityType: 'AgentExecution', entityId: executionId, requestId,
      metadata: { agentId, version: '1.0', provider: 'deterministic', durationMs: Date.now() - startedAt, excludedSimulated, isSimulated } });
    return { agentId, executionId, status: 'COMPLETED' as const, isSimulated, requiresApproval: false,
      data: { scans, excludedSimulated, totalReal, truncated },
      warnings: ['Los registros y códigos no constituyen un diagnóstico mecánico ni certifican seguridad.', 'La ausencia de escaneos no demuestra ausencia de fallas.', ...(isSimulated ? ['El vehículo está marcado como simulado; no se presenta como resultado real.'] : []), ...(excludedSimulated ? ['Los escaneos simulados se excluyeron del resultado real.'] : []), ...(truncated ? ['Se muestran sólo los 12 escaneos reales más recientes.'] : []), ...(scans.some((scan) => scan.codesTruncated) ? ['Algunos escaneos muestran sólo sus primeros 20 códigos.'] : [])],
      sources: scans.map((scan) => ({ sourceEntityType: 'DiagnosticScan', sourceEntityId: scan.id, scannedAt: scan.scannedAt })), createdAt: new Date().toISOString() };
  }
  // analyze vuelve a verificar la autorización del vehículo antes de consultar su historial.
  const analysis = await vehicleHistoryCoverageService.analyze(vehicleId, actor);
  const executionId = randomUUID();
  await writeAudit({
    actorUserId: actor.id, vehicleId, action: 'AI_ANALYSIS_REQUESTED',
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
