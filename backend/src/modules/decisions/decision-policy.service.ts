import type { DecisionCategory, DecisionPriority } from "../../generated/prisma/client";

import { hasInsufficientInformation, hasMileageInconsistency, RuleBasedDecisionProvider } from "./rule-based-decision.provider";
import type { DecisionContext, DecisionProviderResult, PolicyDecision } from "./decision.types";

const priorityRank: Record<DecisionPriority, number> = { LOW: 1, MEDIUM: 2, HIGH: 3, CRITICAL: 4 };
const higherPriority = (first: DecisionPriority, second: DecisionPriority): DecisionPriority => priorityRank[first] >= priorityRank[second] ? first : second;

const recommendedActionFor = (category: DecisionCategory): string => ({
  MECHANICAL: "Solicitar una revisión por un taller mecánico autorizado; la revisión humana debe evaluar la evidencia disponible antes de cualquier reparación.",
  ELECTRICAL: "Solicitar una revisión por un taller eléctrico autorizado; la revisión humana debe evaluar las lecturas y evidencias disponibles.",
  DOCUMENT: "Enviar la documentación a revisión humana autorizada y solicitar evidencia legible o verificable si faltan datos.",
  HISTORY_INCONSISTENCY: "Revisar cronológicamente el kilometraje y las evidencias con el propietario y un responsable autorizado; la señal no atribuye intención ni fraude.",
  INSUFFICIENT_INFORMATION: "Solicitar más datos técnicos o documentación y mantener la incidencia pendiente de revisión humana.",
  GENERAL: "Asignar la incidencia a una persona autorizada para revisión con la evidencia disponible."
})[category];

/** Enforces non-delegable business rules independently from any model response. */
export class DecisionPolicyService {
  private readonly deterministicProvider = new RuleBasedDecisionProvider();
  readonly version = "decision-policy-v1";

  async apply(context: DecisionContext, proposed: DecisionProviderResult): Promise<PolicyDecision> {
    const deterministic = await this.deterministicProvider.decide(context);
    const reasonCodes: string[] = [];
    let category = proposed.category;
    let responsibleDepartment = proposed.responsibleDepartment;
    let priority = higherPriority(proposed.priority, deterministic.priority);

    if (hasMileageInconsistency(context)) {
      category = "HISTORY_INCONSISTENCY";
      responsibleDepartment = "OWNER_AND_SUPERVISOR";
      priority = higherPriority(priority, "HIGH");
      reasonCodes.push("MILEAGE_MATHEMATICAL_INCONSISTENCY");
    } else if (hasInsufficientInformation(context)) {
      category = "INSUFFICIENT_INFORMATION";
      responsibleDepartment = "HUMAN_REVIEW";
      priority = higherPriority(priority, "MEDIUM");
      reasonCodes.push("INSUFFICIENT_AUTHORIZED_INFORMATION");
    }

    reasonCodes.push("HUMAN_REVIEW_REQUIRED", "NO_CERTIFICATION_OR_AUTHORIZATION");
    return {
      ...proposed,
      category,
      responsibleDepartment,
      priority,
      recommendedAction: recommendedActionFor(category),
      requiresHumanReview: true,
      reasonCodes
    };
  }
}

export const decisionPolicyService = new DecisionPolicyService();
