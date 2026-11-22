import { env } from "../../config/env";
import type { VehicleDecisionResult } from "./vehicle-decision-provider";

export type TriagePolicyInput = {
  descripcionProblema: string;
  sintomas: string[];
  codigosOBD: string[];
  observacionesMecanico?: string;
};

export type TriagePolicyResult = {
  maintenanceType: "PREVENTIVE" | "CORRECTIVE_MINOR" | "CORRECTIVE_CRITICAL" | "WARRANTY_INSPECTION" | "INSUFFICIENT_INFORMATION";
  requiresHumanReview: true;
  safetyAlert: boolean;
  recommendedAction: string;
  flags: string[];
  warnings: string[];
  urgencyCriticalProbability: number | null;
};

const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase();

const criticalSignalPatterns = [
  /\b(?:no frena|perdida (?:total )?(?:de )?frenad[oa]|falla(?:n)? (?:los )?frenos?|frenos? no responde|pedal (?:de freno )?(?:no responde|sin respuesta|no funciona|se va al fondo|esponjoso)|fuga de liquido de frenos)\b/,
  /\b(?:direccion (?:no responde|fallando|bloqueada)|volante bloqueado|perdida de control de direccion)\b/,
  /\b(?:incendio|fuego en (?:el )?(?:motor|vehiculo)|llamas|humo denso (?:del|en el) (?:motor|vehiculo))\b/,
  /\b(?:sobrecalentamiento (?:grave|severo)|(?:senales? graves? de )?sobrecalentamiento|sobrecalienta(?:se)? (?:gravemente|de forma grave|mucho)|temperatura (?:del motor )?(?:en zona roja|critica)|vapor abundante (?:del|en el) motor)\b/
];
const negativeContext = /\b(?:no (?:presenta|reporta|menciona|describe|tiene)(?: sintomas? de| indicios de| que)?|sin (?:problemas?|fallas?|indicadores?) (?:en|de)|niega(?: que)?|descarta(?: que)?)\b/;
const safetyTerms = /\b(?:frenos?|frenado|direccion|volante|incendio|fuego|humo|sobrecalentamiento|temperatura del motor)\b/;

export const detectCriticalSafetySignals = (input: TriagePolicyInput): { critical: boolean; ambiguous: boolean } => {
  const text = normalize([input.descripcionProblema, ...input.sintomas, input.observacionesMecanico ?? ""].join(". "));
  const sentences = text
    .split(/[.!?;\n]+/)
    .flatMap((sentence) => sentence.split(/[,;]+|\b(?:pero|aunque|sin embargo)\b/))
    .map((sentence) => sentence.trim())
    .filter(Boolean);
  let critical = false;
  let ambiguous = false;

  for (const sentence of sentences) {
    const hasCritical = criticalSignalPatterns.some((pattern) => pattern.test(sentence));
    const negatedSafetyMention = negativeContext.test(sentence) && safetyTerms.test(sentence);
    if (hasCritical && !negatedSafetyMention) critical = true;
    else if (negatedSafetyMention || (safetyTerms.test(sentence) && !hasCritical)) ambiguous = true;
  }
  return { critical, ambiguous };
};

const maintenanceTypeMap: Record<VehicleDecisionResult["maintenanceType"], TriagePolicyResult["maintenanceType"]> = {
  preventivo: "PREVENTIVE",
  correctivo_menor: "CORRECTIVE_MINOR",
  correctivo_critico: "CORRECTIVE_CRITICAL",
  garantia_inspeccion: "WARRANTY_INSPECTION",
  informacion_insuficiente: "INSUFFICIENT_INFORMATION"
};
const mapMaintenanceType = (type: VehicleDecisionResult["maintenanceType"]): TriagePolicyResult["maintenanceType"] => maintenanceTypeMap[type];

export class VehicleTriagePolicyService {
  evaluate(input: TriagePolicyInput, jev: VehicleDecisionResult | null): TriagePolicyResult {
    const flags: string[] = [];
    const warnings: string[] = [];
    const safety = detectCriticalSafetySignals(input);
    const criticalUrgencyProbability = jev?.urgencyProbabilities?.["3"] ?? 0;
    const roadRisk = jev?.roadSafetyRisk ?? 0;
    const insufficient = input.descripcionProblema.trim().length < 12 && input.sintomas.length === 0 && input.codigosOBD.length === 0 && !input.observacionesMecanico?.trim();
    let maintenanceType = jev ? mapMaintenanceType(jev.maintenanceType) : "INSUFFICIENT_INFORMATION";
    let safetyAlert = false;

    if (!jev) flags.push("MANUAL_FALLBACK_REQUIRES_CLASSIFICATION");
    if (jev?.provider === "RULE_BASED") flags.push("LOCAL_DEMO_RESULT_REQUIRES_REVIEW");
    if (jev?.provider === "TYPESAFE" && jev.maintenanceConfidence !== null && jev.maintenanceConfidence < env.JEV_MIN_CONFIDENCE) flags.push("LOW_MODEL_CONFIDENCE");
    if (jev?.roadSafetyRisk !== null && jev?.roadSafetyRisk !== undefined && roadRisk >= env.JEV_ROAD_RISK_THRESHOLD) {
      safetyAlert = true;
      flags.push("ROAD_SAFETY_RISK_THRESHOLD_EXCEEDED");
    }
    if (jev?.provider === "TYPESAFE" && jev.urgencyProbabilities && criticalUrgencyProbability >= env.JEV_CRITICAL_URGENCY_THRESHOLD) {
      safetyAlert = true;
      flags.push("CRITICAL_URGENCY_PROBABILITY_THRESHOLD_EXCEEDED");
    }
    if (safety.critical) {
      safetyAlert = true;
      maintenanceType = "CORRECTIVE_CRITICAL";
      flags.push("EXPLICIT_CRITICAL_SYMPTOM_REQUIRES_REVIEW");
    }
    if (safety.ambiguous) flags.push("SAFETY_SYMPTOM_CONTEXT_REQUIRES_REVIEW");
    if (insufficient || jev?.maintenanceType === "informacion_insuficiente") {
      maintenanceType = "INSUFFICIENT_INFORMATION";
      flags.push("INSUFFICIENT_REPORT_DATA");
      warnings.push("Agrega síntomas observables, códigos OBD2 o detalles del problema para orientar la revisión.");
    }
    if (safetyAlert) warnings.push("No se puede determinar por esta evaluación si el vehículo es seguro. Solicita valoración profesional; ante una señal inmediata, evita conducir y contacta asistencia vial.");
    warnings.push("La clasificación es una ayuda de priorización; no constituye diagnóstico certificado ni garantiza el estado mecánico.");
    flags.push("HUMAN_REVIEW_REQUIRED", "NO_MECHANICAL_CERTIFICATION");

    const recommendedAction = safetyAlert
      ? "Solicita valoración profesional prioritaria; esta recomendación no certifica si es seguro conducir ni ejecuta asistencia vial."
      : maintenanceType === "INSUFFICIENT_INFORMATION"
        ? "Solicita síntomas, códigos o mediciones adicionales y deja el caso pendiente de evaluación humana."
        : maintenanceType === "PREVENTIVE"
          ? "Programa una revisión preventiva con un taller autorizado y conserva su documentación."
          : maintenanceType === "WARRANTY_INSPECTION"
            ? "Canaliza la solicitud a revisión de garantía o inspección por personal autorizado."
            : "Solicita una revisión profesional y confirma la clasificación con personal autorizado.";

    return { maintenanceType, requiresHumanReview: true, safetyAlert, recommendedAction, flags, warnings, urgencyCriticalProbability: jev?.provider === "TYPESAFE" && jev.urgencyProbabilities ? criticalUrgencyProbability : null };
  }
}

export const vehicleTriagePolicyService = new VehicleTriagePolicyService();
