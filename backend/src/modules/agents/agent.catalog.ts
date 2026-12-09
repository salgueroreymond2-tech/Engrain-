import type { UserRole } from "../../generated/prisma/client";

export const AGENT_IDS = [
  "vehicle-diagnostic",
  "maintenance",
  "vehicle-history",
  "vehicle-research",
  "workshop-assistant",
  "vehicle-purchase-advisor",
  "vehicle-knowledge-assistant",
  "evidence-reviewer",
  "digital-passport-assistant"
] as const;

export type AgentId = typeof AGENT_IDS[number];

export type AgentDefinition = {
  id: AgentId;
  catalogId: "AG-02" | "AG-03" | "AG-04" | "AG-05" | "AG-06" | "AG-07" | "AG-08" | "AG-09" | "AG-12";
  name: string;
  description: string;
  capabilities: string[];
  toolNames: string[];
  roles?: UserRole[];
};

export const agentCatalog: AgentDefinition[] = [
  {
    id: "vehicle-diagnostic",
    catalogId: "AG-03",
    name: "Vehicle Diagnostic Agent",
    description: "Interpreta códigos OBD2 y resume diagnósticos autorizados con referencias.",
    capabilities: ["Códigos DTC", "Explicación de diagnósticos", "Revisiones profesionales"],
    toolNames: ["getVehicleInformation", "getDiagnosticScans", "getDiagnosticCodes", "getVehicleTriageEvaluations", "retrieveAutomotiveKnowledge"]
  },
  {
    id: "maintenance",
    catalogId: "AG-04",
    name: "Maintenance Agent",
    description: "Consulta mantenimientos e intervalos disponibles y señala revisiones pendientes.",
    capabilities: ["Historial de mantenimiento", "Reparaciones registradas", "Intervalos de servicio"],
    toolNames: ["getVehicleInformation", "getPreventiveMaintenance", "getMaintenanceRecords", "getVehicleMileage", "getVehicleHistoryCoverage", "getVehicleTriageEvaluations", "retrieveAutomotiveKnowledge"]
  },
  {
    id: "vehicle-history",
    catalogId: "AG-05",
    name: "Vehicle History Agent",
    description: "Resume eventos, kilometraje, talleres y evidencias autorizados.",
    capabilities: ["Historial cronológico", "Inconsistencias", "Evidencias"],
    toolNames: ["getVehicleInformation", "getVehicleHistory", "getVehicleMileage", "getVehicleHistoryCoverage", "getVehicleDocuments", "getVehicleTriageEvaluations", "retrieveAutomotiveKnowledge"]
  },
  {
    id: "vehicle-research",
    catalogId: "AG-08",
    name: "Vehicle Research Agent",
    description: "Consulta estudios existentes y advierte qué fuentes oficiales requieren consulta manual.",
    capabilities: ["Estudio vehicular disponible", "Hacienda, INS, DEKRA, COSEVI y Registro", "Limitaciones de fuente"],
    toolNames: ["getVehicleInformation", "getOfficialVehicleStudy", "retrieveAutomotiveKnowledge"]
  },
  {
    id: "workshop-assistant",
    catalogId: "AG-07",
    name: "Workshop Assistant Agent",
    description: "Resume órdenes y pendientes operativos de una organización de taller autorizada.",
    capabilities: ["Órdenes de trabajo", "Servicios pendientes", "Atrasos e indicadores"],
    toolNames: ["getWorkshopOrders", "getVehicleTriageEvaluations"],
    roles: ["SUPER_ADMIN", "WORKSHOP_ADMIN", "MECHANIC"]
  },
  {
    id: "vehicle-purchase-advisor",
    catalogId: "AG-09",
    name: "Vehicle Purchase Advisor",
    description: "Organiza la evidencia autorizada y prepara comprobaciones para un comprador.",
    capabilities: ["Estudio vehicular", "Historial y reparaciones", "Aspectos legales por verificar"],
    toolNames: ["getVehicleInformation", "getVehicleHistory", "getMaintenanceRecords", "getDiagnosticScans", "getVehicleHistoryCoverage", "getVehicleDocuments", "getOfficialVehicleStudy", "retrieveAutomotiveKnowledge"]
  },
  {
    id: "vehicle-knowledge-assistant",
    catalogId: "AG-02",
    name: "Vehicle Knowledge Assistant",
    description: "Recupera conocimiento vehicular autorizado con referencias y límites de fuente.",
    capabilities: ["Consulta RAG autorizada", "Fuentes citadas", "Límites y procedencia"],
    toolNames: ["retrieveAutomotiveKnowledge", "getVehicleInformation"]
  },
  {
    id: "evidence-reviewer",
    catalogId: "AG-06",
    name: "Service Evidence Reviewer",
    description: "Resume metadatos de evidencias vinculadas sin abrir archivos ni certificar autenticidad.",
    capabilities: ["Conteo de evidencias", "Tipos de archivo", "Vínculo con registros"],
    toolNames: ["getVehicleInformation", "getVehicleDocuments", "getMaintenanceRecords", "getVehicleHistoryCoverage"]
  },
  {
    id: "digital-passport-assistant",
    catalogId: "AG-12",
    name: "Digital Passport Assistant",
    description: "Prepara un resumen de registros Engrain consultables para orientar una revisión del pasaporte.",
    capabilities: ["Ficha del vehículo", "Historial", "Mantenimientos", "Diagnósticos"],
    toolNames: ["getVehicleInformation", "getVehicleHistory", "getMaintenanceRecords", "getDiagnosticScans", "getVehicleHistoryCoverage"]
  }
];

export const availableAgentsFor = (role: UserRole): AgentDefinition[] =>
  agentCatalog.filter((agent) => !agent.roles || agent.roles.includes(role));

export const agentById = (id: AgentId): AgentDefinition => agentCatalog.find((agent) => agent.id === id)!;
