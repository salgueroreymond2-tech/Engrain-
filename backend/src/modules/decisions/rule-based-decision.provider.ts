import type { DecisionCategory, DecisionDepartment, DecisionPriority } from "../../generated/prisma/client";

import type { DecisionContext, DecisionProvider, DecisionProviderResult } from "./decision.types";

const mechanicalTerms = /\b(engine|motor|oil|aceite|coolant|refrigerante|brake|freno|transmission|transmisi[oó]n|misfire|sobrecalent|overheat|vibraci[oó]n)\b/i;
const electricalTerms = /\b(battery|bater[ií]a|alternator|alternador|volt|electr|sensor|wiring|cableado|ecu|circuit)\b/i;
const urgentTerms = /\b(brake|freno|overheat|sobrecalent|stall|deten|smoke|humo)\b/i;

const priorityRank: Record<DecisionPriority, number> = { LOW: 1, MEDIUM: 2, HIGH: 3, CRITICAL: 4 };
const greaterPriority = (left: DecisionPriority, right: DecisionPriority): DecisionPriority => priorityRank[left] >= priorityRank[right] ? left : right;

export const hasMileageInconsistency = (context: DecisionContext): boolean => {
  let highestMileage = -1;
  for (const log of [...context.mileageLogs].sort((left, right) => left.recordedAt.getTime() - right.recordedAt.getTime())) {
    if (log.inconsistencyDetected || log.mileageKm < highestMileage) return true;
    highestMileage = Math.max(highestMileage, log.mileageKm);
  }
  return false;
};

export const hasInsufficientInformation = (context: DecisionContext): boolean => {
  const textLength = `${context.description} ${context.documentText ?? ""}`.trim().length;
  const dtcCount = context.diagnostics.reduce((count, scan) => count + scan.troubleCodes.length, 0);
  return textLength < 16 && dtcCount === 0 && context.mileageLogs.length === 0 && context.maintenanceCount === 0;
};

const categoryFor = (context: DecisionContext): DecisionCategory => {
  if (hasMileageInconsistency(context)) return "HISTORY_INCONSISTENCY";
  if (hasInsufficientInformation(context)) return "INSUFFICIENT_INFORMATION";
  const text = `${context.description} ${context.documentText ?? ""} ${context.diagnostics.flatMap((scan) => scan.troubleCodes.map((code) => `${code.code} ${code.description ?? ""}`)).join(" ")}`;
  if (context.subjectType === "DOCUMENT") return "DOCUMENT";
  if (electricalTerms.test(text)) return "ELECTRICAL";
  if (mechanicalTerms.test(text)) return "MECHANICAL";
  return "GENERAL";
};

const departmentFor = (category: DecisionCategory): DecisionDepartment => ({
  MECHANICAL: "WORKSHOP_MECHANICAL",
  ELECTRICAL: "WORKSHOP_ELECTRICAL",
  DOCUMENT: "DOCUMENT_REVIEW",
  HISTORY_INCONSISTENCY: "OWNER_AND_SUPERVISOR",
  INSUFFICIENT_INFORMATION: "HUMAN_REVIEW",
  GENERAL: "HUMAN_REVIEW"
} satisfies Record<DecisionCategory, DecisionDepartment>)[category];

const priorityFor = (context: DecisionContext, category: DecisionCategory): DecisionPriority => {
  const allCodes = context.diagnostics.flatMap((scan) => scan.troubleCodes);
  const text = `${context.description} ${context.documentText ?? ""}`;
  if (allCodes.some((code) => code.severity === "CRITICAL") || urgentTerms.test(text)) return "CRITICAL";
  if (category === "HISTORY_INCONSISTENCY" || allCodes.some((code) => code.severity === "WARNING")) return "HIGH";
  if (category === "INSUFFICIENT_INFORMATION") return "MEDIUM";
  if (allCodes.length || category === "MECHANICAL" || category === "ELECTRICAL" || category === "DOCUMENT") return "MEDIUM";
  return "LOW";
};

/** Deterministic and testable baseline. It never asserts a repair, fraud, or vehicle condition. */
export class RuleBasedDecisionProvider implements DecisionProvider {
  readonly key = "RULE_BASED" as const;
  readonly model = "engrain-rules-v1";

  isConfigured(): boolean {
    return true;
  }

  async decide(context: DecisionContext): Promise<DecisionProviderResult> {
    const category = categoryFor(context);
    const priority = priorityFor(context, category);
    return {
      category,
      priority: greaterPriority(priority, "LOW"),
      responsibleDepartment: departmentFor(category),
      provider: this.key,
      model: this.model,
      providerResponse: {
        method: "deterministic-rules",
        mileageInconsistencyDetected: hasMileageInconsistency(context),
        insufficientInformationDetected: hasInsufficientInformation(context)
      }
    };
  }
}
