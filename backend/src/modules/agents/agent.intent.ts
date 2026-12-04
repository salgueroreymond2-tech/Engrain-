import type { UserRole } from "../../generated/prisma/client";

import type { AgentId } from "./agent.catalog";

const normalize = (value: string): string => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase();

const patterns: Record<Exclude<AgentId, "workshop-assistant">, RegExp> = {
  "vehicle-knowledge-assistant": /\b(conocimiento vehicular|manual del vehiculo|ficha tecnica|especificaciones del vehiculo|como funciona el sistema|consulta tecnica)\b/,
  "evidence-reviewer": /\b(revis(ar|ion) evidencia|evidencias de servicio|documentos de servicio|comprobantes|facturas del vehiculo|archivos del vehiculo)\b/,
  "digital-passport-assistant": /\b(pasaporte digital|resumen del vehiculo|compartir historial|secciones del pasaporte|informacion compartida)\b/,
  "vehicle-purchase-advisor": /\b(compr(ar|a|ador)|antes de comprar|vehiculo usado|conviene|riesgo de compra|precompra|buyer)\b/,
  "vehicle-research": /\b(hacienda|valor fiscal|impuestos?|marchamo|ins\b|dekra|cosevi|registro nacional|gravamen|prenda|multa|infraccion|estudio vehicular|fuente oficial)\b/,
  "vehicle-diagnostic": /\b(obd2|dtc|p0[0-9a-f]{3}|codigo(s)? de falla|diagnostic(o|os)?|check engine|sensor|rpm|temperatura del motor|falla electrica|falla mecanica)\b/,
  maintenance: /\b(mantenimiento|servicio|aceite|intervalo|pendiente|proximo cambio|reparacion|pieza|filtro)\b/,
  "vehicle-history": /\b(historial|kilometraje|odometro|inconsistencia|evidencia|taller(es)? responsable(s)?|evento|pasaporte)\b/
};

const workshopPattern = /\b(orden(es)? de trabajo|atrasad[oa]s?|pendientes?|carga de trabajo|indicadores|productividad|operacion|taller)\b/;
const domains = [patterns["vehicle-diagnostic"], patterns.maintenance, patterns["vehicle-history"], patterns["vehicle-research"]];

export const selectAgent = (question: string, role: UserRole, hasVehicle: boolean): AgentId => {
  const normalized = normalize(question);
  if (["WORKSHOP_ADMIN", "MECHANIC", "SUPER_ADMIN"].includes(role) && workshopPattern.test(normalized) && !patterns["vehicle-purchase-advisor"].test(normalized)) return "workshop-assistant";
  if (patterns["evidence-reviewer"].test(normalized)) return "evidence-reviewer";
  if (patterns["digital-passport-assistant"].test(normalized)) return "digital-passport-assistant";
  if (patterns["vehicle-knowledge-assistant"].test(normalized)) return "vehicle-knowledge-assistant";
  if (patterns["vehicle-purchase-advisor"].test(normalized)) return "vehicle-purchase-advisor";
  if (patterns["vehicle-research"].test(normalized)) return "vehicle-research";
  if (patterns["vehicle-diagnostic"].test(normalized)) return "vehicle-diagnostic";
  if (patterns.maintenance.test(normalized)) return "maintenance";
  if (patterns["vehicle-history"].test(normalized) || hasVehicle) return "vehicle-history";
  return "vehicle-history";
};

export const chooseModelTier = (question: string, agentId: AgentId): "STANDARD" | "ADVANCED" => {
  const normalized = normalize(question);
  const matchedDomains = domains.filter((pattern) => pattern.test(normalized)).length;
  const complexLanguage = /\b(completo|integral|comparar|comparacion|contradiccion|conflicto|analisis profundo|evaluacion de compra|riesgos?)\b/.test(normalized);
  return agentId === "vehicle-purchase-advisor" || matchedDomains > 1 || complexLanguage || question.length > 600 ? "ADVANCED" : "STANDARD";
};
