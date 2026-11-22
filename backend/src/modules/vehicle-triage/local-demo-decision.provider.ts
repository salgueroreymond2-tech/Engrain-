import { vehicleDecisionResultSchema, type VehicleDecisionProvider } from "./vehicle-decision-provider";
import type { TriageProviderInput } from "./type-safe-jev.provider";
import { detectCriticalSafetySignals } from "./vehicle-triage-policy.service";

const normalize = (value: string): string => value
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLocaleLowerCase();

const isPreventive = /\b(?:cambio de aceite|aceite y filtros?|filtros? de (?:aire|aceite|cabina|combustible)|mantenimiento (?:preventivo|rutinario|programado)|revision periodica|servicio programado)\b/;
const isWarranty = /\b(?:garantia|reclamo de garantia|revision por garantia|inspeccion de garantia)\b/;
const isMinor = /\b(?:luces? interiores?|luz interior|radio|pantalla|aire acondicionado|ventanas? electricas?|elevalunas?|cerradura|limpiaparabrisas|accesorio electrico)\b/;

export class LocalDemoDecisionProvider implements VehicleDecisionProvider {
  readonly provider = "RULE_BASED" as const;

  async evaluate(input: TriageProviderInput) {
    const reportText = normalize([
      input.descripcionProblema,
      ...input.sintomas,
      ...input.codigosOBD,
      input.observacionesMecanico ?? ""
    ].join(". "));
    const safety = detectCriticalSafetySignals(input);

    let maintenanceType: "preventivo" | "correctivo_menor" | "correctivo_critico" | "garantia_inspeccion" | "informacion_insuficiente";
    let urgencyClass: "baja_programable" | "media_requiere_revision" | "alta_revision_prioritaria" | "critica_no_circular";
    let demoRuleId: string;
    let uncertaintyReason: string | null = null;

    if (safety.critical) {
      maintenanceType = "correctivo_critico";
      urgencyClass = "critica_no_circular";
      demoRuleId = "explicit-critical-symptom-v1";
    } else if (safety.ambiguous) {
      maintenanceType = "informacion_insuficiente";
      urgencyClass = "alta_revision_prioritaria";
      demoRuleId = "ambiguous-safety-context-v1";
      uncertaintyReason = "El reporte menciona un sistema relacionado con seguridad sin describir claramente el síntoma.";
    } else if (isWarranty.test(reportText)) {
      maintenanceType = "garantia_inspeccion";
      urgencyClass = "media_requiere_revision";
      demoRuleId = "warranty-request-v1";
    } else if (isPreventive.test(reportText)) {
      maintenanceType = "preventivo";
      urgencyClass = "baja_programable";
      demoRuleId = "scheduled-maintenance-v1";
    } else if (isMinor.test(reportText)) {
      maintenanceType = "correctivo_menor";
      urgencyClass = "media_requiere_revision";
      demoRuleId = "minor-accessory-issue-v1";
    } else {
      maintenanceType = "informacion_insuficiente";
      urgencyClass = "media_requiere_revision";
      demoRuleId = "insufficient-report-v1";
      uncertaintyReason = "Las reglas locales no encontraron suficiente información para orientar una clasificación.";
    }

    return vehicleDecisionResultSchema.parse({
      provider: "RULE_BASED",
      model: null,
      modelVersion: null,
      maintenanceType,
      maintenanceConfidence: null,
      maintenanceProbabilities: null,
      urgencyClass,
      urgencyScore: null,
      urgencyConfidence: null,
      urgencyProbabilities: null,
      roadSafetyRisk: null,
      towingProbability: null,
      usage: null,
      uncertaintyReason,
      demoRuleId
    });
  }
}

export const localDemoDecisionProvider = new LocalDemoDecisionProvider();
