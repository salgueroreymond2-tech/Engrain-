import "dotenv/config";
import { hash } from "bcryptjs";
import { createHash } from "node:crypto";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { assertSafeDemoSeedTarget, requireDemoSeedPassword } from "../src/shared/security/demo-seed-safety";

import { vehicleInformationProviders } from "../src/modules/external-data/providers/registry";

const databaseUrl = assertSafeDemoSeedTarget(process.env.DATABASE_URL, process.env.ENGRAIN_ALLOW_DEMO_SEED);
const demoPassword = requireDemoSeedPassword(process.env.ENGRAIN_DEMO_SEED_PASSWORD);
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
const sha256 = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const normalizeCatalogName = (value: string) => value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
const catalogSlug = (value: string) => normalizeCatalogName(value).replace(/\s+/g, "-");
const diagnosticCatalogSeed = JSON.parse(readFileSync(resolve(__dirname, "seed-data/diagnostic-catalog.json"), "utf8")) as Array<{
  code: string; title: string; plainLanguage: string; recommendedChecks: string[]; severity: "INFO" | "WARNING" | "CRITICAL";
}>;

const ensureCurrentUserOwnership = async (vehicleId: string, userId: string) => {
  const current = await prisma.vehicleOwnership.findFirst({ where: { vehicleId, userId, isCurrent: true } });
  if (!current) {
    await prisma.vehicleOwnership.create({ data: { vehicleId, userId, ownerKind: "USER" } });
  }
};

async function main() {
  if (process.argv.includes("--dtc-catalog-only")) {
    const admin = await prisma.user.findFirst({ where: { role: "SUPER_ADMIN", isActive: true }, orderBy: { createdAt: "asc" }, select: { id: true } });
    if (!admin) throw new Error("An active SUPER_ADMIN account is required to seed the platform DTC knowledge document.");
    await seedDiagnosticCodeCatalog(admin.id);
    console.info("DTC demo knowledge document and chunks were written to PostgreSQL through Prisma.");
    return;
  }
  const passwordHash = await hash(demoPassword, 12);
  await Promise.all(vehicleInformationProviders().map(({ definition }) => prisma.externalDataProvider.upsert({
    where: { code: definition.code },
    update: {
      name: definition.name, status: definition.status, supportsPlateLookup: definition.supportsPlateLookup,
      allowsAutomation: definition.allowsAutomation, requiresCredentials: definition.requiresCredentials,
      requiresAgreement: definition.requiresAgreement, documentationUrl: definition.documentationUrl,
      manualPortalUrl: definition.manualPortalUrl, dataClassification: definition.dataClassification,
      termsSummary: definition.termsSummary
    },
    create: {
      code: definition.code, name: definition.name, status: definition.status, supportsPlateLookup: definition.supportsPlateLookup,
      allowsAutomation: definition.allowsAutomation, requiresCredentials: definition.requiresCredentials,
      requiresAgreement: definition.requiresAgreement, documentationUrl: definition.documentationUrl,
      manualPortalUrl: definition.manualPortalUrl, dataClassification: definition.dataClassification,
      termsSummary: definition.termsSummary
    }
  })));
  const [superAdmin, owner, workshopAdmin, mechanic, dealershipAdmin, salesAgent] = await Promise.all([
    prisma.user.upsert({
      where: { email: "admin@engrain.test" },
      update: { name: "Avery Admin", role: "SUPER_ADMIN", isActive: true, passwordHash },
      create: { name: "Avery Admin", email: "admin@engrain.test", role: "SUPER_ADMIN", passwordHash }
    }),
    prisma.user.upsert({
      where: { email: "owner@engrain.test" },
      update: { name: "Olivia Owner", role: "VEHICLE_OWNER", isActive: true, passwordHash },
      create: { name: "Olivia Owner", email: "owner@engrain.test", role: "VEHICLE_OWNER", passwordHash }
    }),
    prisma.user.upsert({
      where: { email: "workshop.admin@engrain.test" },
      update: { name: "Walter Workshop", role: "WORKSHOP_ADMIN", isActive: true, passwordHash },
      create: { name: "Walter Workshop", email: "workshop.admin@engrain.test", role: "WORKSHOP_ADMIN", passwordHash }
    }),
    prisma.user.upsert({
      where: { email: "mechanic@engrain.test" },
      update: { name: "Maya Mechanic", role: "MECHANIC", isActive: true, passwordHash },
      create: { name: "Maya Mechanic", email: "mechanic@engrain.test", role: "MECHANIC", passwordHash }
    }),
    prisma.user.upsert({
      where: { email: "dealer.admin@engrain.test" },
      update: { name: "Diego Dealer", role: "DEALERSHIP_ADMIN", isActive: true, passwordHash },
      create: { name: "Diego Dealer", email: "dealer.admin@engrain.test", role: "DEALERSHIP_ADMIN", passwordHash }
    }),
    prisma.user.upsert({
      where: { email: "sales@engrain.test" },
      update: { name: "Sofia Sales", role: "SALES_AGENT", isActive: true, passwordHash },
      create: { name: "Sofia Sales", email: "sales@engrain.test", role: "SALES_AGENT", passwordHash }
    })
  ]);

  await seedVehicleCatalog(superAdmin.id);
  await seedDiagnosticCodeCatalog(superAdmin.id);

  const workshopOrganization = await prisma.organization.upsert({
    where: { taxId: "DEMO-WS-001" },
    update: { name: "Torque Trust Workshop", type: "WORKSHOP", isActive: true },
    create: { name: "Torque Trust Workshop", type: "WORKSHOP", taxId: "DEMO-WS-001", email: "hello@torquetrust.test" }
  });
  const dealershipOrganization = await prisma.organization.upsert({
    where: { taxId: "DEMO-DEALER-001" },
    update: { name: "DriveTrust Motors", type: "DEALERSHIP", isActive: true },
    create: { name: "DriveTrust Motors", type: "DEALERSHIP", taxId: "DEMO-DEALER-001", email: "sales@drivetrust.test" }
  });

  await Promise.all([
    prisma.organizationMember.upsert({ where: { organizationId_userId: { organizationId: workshopOrganization.id, userId: workshopAdmin.id } }, update: { role: "WORKSHOP_ADMIN", status: "ACTIVE" }, create: { organizationId: workshopOrganization.id, userId: workshopAdmin.id, role: "WORKSHOP_ADMIN" } }),
    prisma.organizationMember.upsert({ where: { organizationId_userId: { organizationId: workshopOrganization.id, userId: mechanic.id } }, update: { role: "MECHANIC", status: "ACTIVE" }, create: { organizationId: workshopOrganization.id, userId: mechanic.id, role: "MECHANIC" } }),
    prisma.organizationMember.upsert({ where: { organizationId_userId: { organizationId: dealershipOrganization.id, userId: dealershipAdmin.id } }, update: { role: "DEALERSHIP_ADMIN", status: "ACTIVE" }, create: { organizationId: dealershipOrganization.id, userId: dealershipAdmin.id, role: "DEALERSHIP_ADMIN" } }),
    prisma.organizationMember.upsert({ where: { organizationId_userId: { organizationId: dealershipOrganization.id, userId: salesAgent.id } }, update: { role: "SALES_AGENT", status: "ACTIVE" }, create: { organizationId: dealershipOrganization.id, userId: salesAgent.id, role: "SALES_AGENT" } })
  ]);

  const workshop = await prisma.workshop.upsert({
    where: { organizationId: workshopOrganization.id },
    update: { name: "Torque Trust Workshop", isActive: true },
    create: { organizationId: workshopOrganization.id, name: "Torque Trust Workshop", phone: "+506-5555-0100", address: "San José, Costa Rica" }
  });

  const vehicle = await prisma.vehicle.upsert({
    where: { vin: "1HGCM82633A004352" },
    update: { plate: "DEMO-001", make: "Honda", model: "Accord", year: 2020, mileageKm: 72_450, status: "ACTIVE", dataSource: "MANUAL", isSimulated: true },
    create: { vin: "1HGCM82633A004352", plate: "DEMO-001", make: "Honda", model: "Accord", year: 2020, mileageKm: 72_450, dataSource: "MANUAL", isSimulated: true }
  });
  await ensureCurrentUserOwnership(vehicle.id, owner.id);

  await prisma.vehicleAccessGrant.upsert({
    where: { vehicleId_targetKey: { vehicleId: vehicle.id, targetKey: `workshop:${workshop.id}` } },
    update: { permission: "SERVICE", status: "ACTIVE", expiresAt: null, revokedAt: null, grantedById: owner.id },
    create: { vehicleId: vehicle.id, targetKey: `workshop:${workshop.id}`, workshopId: workshop.id, grantedById: owner.id, permission: "SERVICE" }
  });

  const device = await prisma.device.upsert({
    where: { serialNumber: "ENGRAIN-OBD2-DEMO-001" },
    update: { vehicleId: vehicle.id, organizationId: workshopOrganization.id, registeredByUserId: workshopAdmin.id, status: "ACTIVE" },
    create: { serialNumber: "ENGRAIN-OBD2-DEMO-001", type: "OBD2_GENERIC", vehicleId: vehicle.id, organizationId: workshopOrganization.id, registeredByUserId: workshopAdmin.id }
  });
  const seededScanContent = { vehicleId: vehicle.id, providerKey: "simulated-obd", scenario: "misfire", mileageKm: 72_400, dtcs: ["P0300"] };
  const scan = (await prisma.diagnosticScan.findFirst({ where: { deviceId: device.id, vehicleId: vehicle.id } })) ?? await prisma.diagnosticScan.create({
    data: {
      vehicleId: vehicle.id, deviceId: device.id, organizationId: workshopOrganization.id, performedByUserId: mechanic.id,
      source: "OBD2", recordSource: "SIMULATED", providerKey: "simulated-obd", providerMetadata: { scenario: "misfire", purpose: "hackathon-demo" },
      isSimulated: true, physicalConnectionVerified: false, integrityStatus: "FINALIZED", contentHash: sha256(seededScanContent), finalizedHash: sha256({ seededScanContent, version: 1 }), finalizedAt: new Date(),
      status: "SUCCESS", mileageKm: 72_400, rawPayload: { protocol: "SIMULATED-OBD2", simulated: true, scenario: "misfire" }
    }
  });
  await prisma.diagnosticScan.update({
    where: { id: scan.id },
    data: {
      providerKey: "simulated-obd", providerMetadata: { scenario: "misfire", purpose: "hackathon-demo" }, isSimulated: true, physicalConnectionVerified: false,
      recordSource: "SIMULATED", integrityStatus: "FINALIZED", contentHash: sha256(seededScanContent), finalizedHash: sha256({ seededScanContent, version: 1 }), finalizedAt: new Date(),
      rawPayload: { protocol: "SIMULATED-OBD2", simulated: true, scenario: "misfire" }
    }
  });
  await prisma.diagnosticTroubleCode.upsert({
    where: { scanId_code: { scanId: scan.id, code: "P0300" } },
    update: { status: "ACTIVE", severity: "WARNING", description: "Random/multiple cylinder misfire detected." },
    create: { scanId: scan.id, code: "P0300", status: "ACTIVE", severity: "WARNING", description: "Random/multiple cylinder misfire detected." }
  });
  const demoMeasurements = [
    { metric: "engine_rpm", label: "RPM del motor", rawValue: "920", normalizedValue: 920, unit: "rpm" },
    { metric: "coolant_temperature", label: "Temperatura del refrigerante", rawValue: "89", normalizedValue: 89, unit: "°C" },
    { metric: "vehicle_speed", label: "Velocidad del vehículo", rawValue: "0", normalizedValue: 0, unit: "km/h" },
    { metric: "fuel_level", label: "Nivel de combustible", rawValue: "62.4", normalizedValue: 62.4, unit: "%" },
    { metric: "control_module_voltage", label: "Voltaje del módulo", rawValue: "13.9", normalizedValue: 13.9, unit: "V" },
    { metric: "catalyst_monitor", label: "Monitor de catalizador", rawValue: "COMPLETE", normalizedValue: undefined, unit: undefined }
  ];
  for (const item of demoMeasurements) {
    const exists = await prisma.diagnosticMeasurement.findFirst({ where: { scanId: scan.id, metric: item.metric } });
    if (!exists) await prisma.diagnosticMeasurement.create({ data: { scanId: scan.id, ...item, recordSource: "SIMULATED" } });
  }

  const workOrder = await prisma.workOrder.upsert({
    where: { reference: "WO-DEMO-0001" },
    update: { vehicleId: vehicle.id, workshopId: workshop.id, organizationId: workshopOrganization.id, createdByUserId: workshopAdmin.id, assignedMechanicId: mechanic.id, status: "COMPLETED" },
    create: { reference: "WO-DEMO-0001", vehicleId: vehicle.id, workshopId: workshop.id, organizationId: workshopOrganization.id, createdByUserId: workshopAdmin.id, assignedMechanicId: mechanic.id, status: "COMPLETED", title: "Diagnóstico y cambio de bujías", description: "Servicio ficticio para la demostración.", closedAt: new Date() }
  });
  const maintenance = (await prisma.maintenanceRecord.findFirst({ where: { workOrderId: workOrder.id } })) ?? await prisma.maintenanceRecord.create({
    data: { vehicleId: vehicle.id, workOrderId: workOrder.id, workshopId: workshop.id, organizationId: workshopOrganization.id, createdByUserId: mechanic.id, status: "COMPLETED", recordSource: "SIMULATED", title: "Cambio de bujías", description: "Mantenimiento ficticio asociado al vehículo.", performedAt: new Date(), mileageKm: 72_450 }
  });
  if (!(await prisma.serviceProcedure.findFirst({ where: { maintenanceRecordId: maintenance.id, name: "Reemplazo de bujías" } }))) {
    await prisma.serviceProcedure.create({ data: { maintenanceRecordId: maintenance.id, name: "Reemplazo de bujías", laborMinutes: 45, completedAt: new Date() } });
  }
  if (!(await prisma.servicePart.findFirst({ where: { maintenanceRecordId: maintenance.id, partNumber: "NGK-DEMO-4" } }))) {
    await prisma.servicePart.create({ data: { maintenanceRecordId: maintenance.id, partNumber: "NGK-DEMO-4", name: "Juego de bujías", quantity: 1, unitCostCents: 4500 } });
  }
  await prisma.serviceEvidence.upsert({
    where: { storageKey: "demo/vehicles/1HGCM82633A004352/maintenance-invoice.pdf" },
    update: { maintenanceRecordId: maintenance.id, uploadedByUserId: mechanic.id },
    create: { maintenanceRecordId: maintenance.id, uploadedByUserId: mechanic.id, type: "INVOICE", storageKey: "demo/vehicles/1HGCM82633A004352/maintenance-invoice.pdf", fileName: "factura-demo.pdf", mimeType: "application/pdf", sizeBytes: 12_000, sha256: "f5a5fd42d16a20302798ef6ed309979b43003d2320d5c688cc1a352f5b3b3c71" }
  });
  if (!(await prisma.maintenanceSchedule.findFirst({ where: { vehicleId: vehicle.id, title: "Cambio de aceite" } }))) {
    await prisma.maintenanceSchedule.create({ data: { vehicleId: vehicle.id, createdByUserId: owner.id, title: "Cambio de aceite", intervalKm: 8_000, nextDueMileageKm: 80_450, status: "ACTIVE" } });
  }
  if (!(await prisma.vehicleMileageLog.findFirst({ where: { vehicleId: vehicle.id, mileageKm: 72_450, recordSource: "SIMULATED" } }))) {
    await prisma.vehicleMileageLog.create({ data: { vehicleId: vehicle.id, recordedByUserId: mechanic.id, organizationId: workshopOrganization.id, mileageKm: 72_450, recordSource: "SIMULATED" } });
  }
  const passport = (await prisma.vehiclePassport.findFirst({ where: { vehicleId: vehicle.id, createdByUserId: owner.id, status: "ACTIVE" } })) ?? await prisma.vehiclePassport.create({
    data: {
      vehicleId: vehicle.id,
      createdByUserId: owner.id,
      publicToken: randomBytes(32).toString("base64url"),
      visibility: "SHAREABLE",
      expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1_000),
      snapshot: { title: "Pasaporte demo", maintenanceCount: 1, diagnosticCount: 1 }
    }
  });
  if (!(await prisma.notification.findFirst({ where: { userId: owner.id, vehicleId: vehicle.id, type: "DIAGNOSTIC_READY" } }))) {
    await prisma.notification.create({ data: { userId: owner.id, vehicleId: vehicle.id, type: "DIAGNOSTIC_READY", title: "Diagnóstico disponible", body: `El pasaporte ${passport.publicToken} está listo para demostración.` } });
  }
  await prisma.auditLog.create({ data: { actorUserId: superAdmin.id, vehicleId: vehicle.id, action: "CREATE", entityType: "Seed", entityId: vehicle.id, metadata: { fictional: true } } });

  console.info("ENGRAIN synthetic seed completed. Fictional accounts were written to the explicitly allowed local database.");
}

async function seedDiagnosticCodeCatalog(uploadedByUserId: string) {
  const sourceEntityType = "DiagnosticCodeCatalog";
  const sourceEntityId = "engrain-demo-dtc-v1";
  const documentContent = diagnosticCatalogSeed.map((entry) => `${entry.code}: ${entry.title}\nDescripción: ${entry.plainLanguage}\nRevisiones sugeridas: ${entry.recommendedChecks.join("; ")}`).join("\n\n");
  const metadata = { sourceName: "ENGRAIN DEMO SEED", sourceVersion: "demo-v1", isDemo: true, reviewStatus: "PENDING_REVIEW" };
  const documentData = {
    scope: "PLATFORM" as const,
    sourceType: "DTC_CATALOG" as const,
    status: "READY" as const,
    title: "Catálogo DTC de demostración Engrain",
    originalFileName: "diagnostic-catalog.json",
    mimeType: "application/json",
    sourceEntityType,
    sourceEntityId,
    uploadedByUserId,
    contentHash: sha256(documentContent),
    textLength: documentContent.length,
    extractionMethod: "SEED_DATA",
    injectionRisk: false,
    injectionSignals: [],
    metadata,
    processedAt: new Date()
  };
  const existing = await prisma.knowledgeDocument.findFirst({ where: { scope: "PLATFORM", sourceType: "DTC_CATALOG", title: "Catálogo DTC de demostración Engrain", sourceEntityType, sourceEntityId, uploadedByUserId }, select: { id: true } });
  const document = existing
    ? await prisma.knowledgeDocument.update({ where: { id: existing.id }, data: documentData })
    : await prisma.knowledgeDocument.create({ data: documentData });

  await prisma.documentChunk.deleteMany({ where: { documentId: document.id } });
  await prisma.documentChunk.createMany({ data: diagnosticCatalogSeed.map((entry, sequence) => {
    const content = `${entry.code}: ${entry.title}\nDescripción: ${entry.plainLanguage}\nRevisiones sugeridas: ${entry.recommendedChecks.join("; ")}`;
    return {
      documentId: document.id, sequence, content, contentHash: sha256(content), tokenEstimate: Math.ceil(content.split(/\s+/).length * 1.3),
      metadata: { ...metadata, code: entry.code, title: entry.title, plainLanguage: entry.plainLanguage, recommendedChecks: entry.recommendedChecks, severity: entry.severity, sourceType: "DEMO", sourceUrl: null }
    };
  }) });
}

async function seedVehicleCatalog(superAdminId: string) {
  const sourceDefinitions = [
    {
      code: "MOPT-VEHICLE-REGISTRY",
      type: "OFFICIAL_REGISTRY" as const,
      name: "MOPT vehicle registry catalog",
      publisher: "Ministerio de Obras Públicas y Transportes de Costa Rica",
      title: "Registro de vehículos por marca, estilo y características",
      url: "https://repositorio.mopt.go.cr/server/api/core/bitstreams/2133afe0-604e-4a79-b8e9-6af4c642084a/content",
      version: "consulted-2026-11-21",
      accessedAt: new Date("2026-11-21T12:00:00.000Z"),
      reusePermission: "UNKNOWN" as const,
      notes: "Official MOPT reference used for a few manually curated public facts. The item-specific reuse license is not shown in the repository metadata; bulk imports from this source remain blocked until permission is confirmed."
    },
    {
      code: "TOYOTA-CR-CURRENT",
      type: "OFFICIAL_IMPORTER" as const,
      name: "Toyota Costa Rica current models",
      publisher: "Grupo Purdy / Toyota Costa Rica",
      title: "Toyota Costa Rica new vehicle lineup",
      url: "https://www.toyotacr.com/",
      version: "consulted-2026-11-21",
      accessedAt: new Date("2026-11-21T12:00:00.000Z"),
      reusePermission: "REFERENCE_ONLY" as const,
      notes: "Reference used for manually curated model names and current-market presence only. No images, logos, descriptions or bulk technical catalog data are copied."
    },
    {
      code: "BYD-CR-CURRENT",
      type: "OFFICIAL_IMPORTER" as const,
      name: "BYD Costa Rica current models",
      publisher: "Cori Motors / BYD Costa Rica",
      title: "Precios nuevos - BYD Costa Rica",
      url: "https://bydautocr.com/precios-nuevos/",
      version: "consulted-2026-11-21",
      accessedAt: new Date("2026-11-21T12:00:00.000Z"),
      reusePermission: "REFERENCE_ONLY" as const,
      notes: "Reference used for manually curated model names and current-market presence only. No images, logos, descriptions or bulk technical catalog data are copied."
    },
    {
      code: "HONDA-CR-CURRENT", type: "OFFICIAL_IMPORTER" as const,
      name: "Honda Costa Rica current models", publisher: "Honda Costa Rica",
      title: "Nuestros Vehiculos Honda", url: "https://appweb.hondacostarica.com/",
      version: "consulted-2026-11-21", accessedAt: new Date("2026-11-21T12:00:00.000Z"),
      reusePermission: "REFERENCE_ONLY" as const,
      notes: "Manual reference for local model-name presence only. No photos, logos, promotional copy or technical dataset is copied."
    },
    {
      code: "KIA-CR-CURRENT", type: "OFFICIAL_IMPORTER" as const,
      name: "Kia Costa Rica current models", publisher: "Kia Costa Rica",
      title: "Nuestros modelos", url: "https://kia.cr/nuestros-modelos/",
      version: "consulted-2026-11-21", accessedAt: new Date("2026-11-21T12:00:00.000Z"),
      reusePermission: "REFERENCE_ONLY" as const,
      notes: "Manual reference for local model-name presence only. No photos, logos, promotional copy or technical dataset is copied."
    },
    {
      code: "CHERY-CR-CURRENT", type: "OFFICIAL_IMPORTER" as const,
      name: "Chery Costa Rica current models", publisher: "CoriCar / Chery Costa Rica",
      title: "Modelos Chery Costa Rica", url: "https://www.cherycr.com/",
      version: "consulted-2026-11-21", accessedAt: new Date("2026-11-21T12:00:00.000Z"),
      reusePermission: "REFERENCE_ONLY" as const,
      notes: "Manual reference for local model-name presence only. No photos, logos, promotional copy or technical dataset is copied."
    },
    {
      code: "GEELY-CR-CURRENT", type: "OFFICIAL_IMPORTER" as const,
      name: "Geely Costa Rica current models", publisher: "Veinsa Motors / Geely Costa Rica",
      title: "Modelos Geely", url: "https://www.geely.cr/",
      version: "consulted-2026-11-21", accessedAt: new Date("2026-11-21T12:00:00.000Z"),
      reusePermission: "REFERENCE_ONLY" as const,
      notes: "Manual reference for local model-name presence only. No photos, logos, promotional copy or technical dataset is copied."
    },
    {
      code: "SUZUKI-CR-CURRENT", type: "OFFICIAL_IMPORTER" as const,
      name: "Suzuki Costa Rica current models", publisher: "Inchcape / Suzuki Costa Rica",
      title: "Carros nuevos Suzuki", url: "https://www.suzuki.cr/",
      version: "consulted-2026-11-21", accessedAt: new Date("2026-11-21T12:00:00.000Z"),
      reusePermission: "REFERENCE_ONLY" as const,
      notes: "Manual reference for local model-name presence only. No photos, logos, promotional copy or technical dataset is copied."
    },
    {
      code: "NISSAN-CR-CURRENT", type: "OFFICIAL_IMPORTER" as const,
      name: "Nissan Costa Rica current models", publisher: "Nissan Costa Rica",
      title: "Nissan Costa Rica", url: "https://www.nissancr.com/",
      version: "consulted-2026-11-21", accessedAt: new Date("2026-11-21T12:00:00.000Z"),
      reusePermission: "REFERENCE_ONLY" as const,
      notes: "Manual reference for local model-name presence only. No photos, logos, promotional copy or technical dataset is copied."
    }
  ];
  const sources = new Map<string, string>();
  for (const source of sourceDefinitions) {
    const saved = await prisma.vehicleCatalogSource.upsert({
      where: { code: source.code },
      update: { ...source, isActive: true },
      create: { ...source, createdByUserId: superAdminId }
    });
    sources.set(source.code, saved.id);
  }
  const moptSourceId = sources.get("MOPT-VEHICLE-REGISTRY")!;
  const toyotaSourceId = sources.get("TOYOTA-CR-CURRENT")!;
  const bydSourceId = sources.get("BYD-CR-CURRENT")!;
  const hondaSourceId = sources.get("HONDA-CR-CURRENT")!;
  const kiaSourceId = sources.get("KIA-CR-CURRENT")!;
  const cherySourceId = sources.get("CHERY-CR-CURRENT")!;
  const geelySourceId = sources.get("GEELY-CR-CURRENT")!;
  const suzukiSourceId = sources.get("SUZUKI-CR-CURRENT")!;
  const nissanSourceId = sources.get("NISSAN-CR-CURRENT")!;

  const bodyTypes = [
    { code: "SEDAN_4_PUERTAS", name: "Sedan 4 puertas", category: "AUTOMOBILE" as const },
    { code: "TODO_TERRENO_4_PUERTAS", name: "Todo terreno 4 puertas", category: "AUTOMOBILE" as const },
    { code: "SUV_CROSSOVER", name: "SUV / crossover", category: "AUTOMOBILE" as const },
    { code: "PICKUP", name: "Pickup", category: "COMMERCIAL" as const },
    { code: "VAN", name: "Van", category: "COMMERCIAL" as const },
    { code: "BUS", name: "Bus", category: "COMMERCIAL" as const }
  ];
  for (const body of bodyTypes) {
    await prisma.vehicleBodyType.upsert({ where: { code: body.code }, update: { name: body.name, category: body.category, isActive: true }, create: body });
  }
  const fuels = [
    ["GASOLINE", "Gasoline", false], ["DIESEL", "Diesel", false], ["HYBRID", "Hybrid", true],
    ["PLUGIN_HYBRID", "Plug-in hybrid", true], ["ELECTRIC", "Electric", true], ["LPG", "LPG", false],
    ["CNG", "CNG", false], ["HYDROGEN", "Hydrogen", true], ["OTHER", "Other", false]
  ] as const;
  for (const [code, name, isElectrified] of fuels) {
    await prisma.vehicleFuelType.upsert({ where: { code }, update: { name, isElectrified, isActive: true }, create: { code, name, isElectrified } });
  }

  const createBrand = async (name: string, sourceId: string) => {
    const normalizedName = normalizeCatalogName(name);
    return prisma.vehicleCatalogBrand.upsert({
      where: { slug: catalogSlug(name) },
      update: { name, normalizedName, sourceId, status: "ACTIVE" },
      create: { name, normalizedName, slug: catalogSlug(name), sourceId, status: "ACTIVE" }
    });
  };
  const toyota = await createBrand("Toyota", toyotaSourceId);
  const byd = await createBrand("BYD", bydSourceId);

  const createModel = async (brandId: string, name: string, sourceId: string, marketStatus: "CURRENT" | "DISCONTINUED" | "UNKNOWN", registralStyle?: string, bodyTypeCode?: string) => {
    const normalizedName = normalizeCatalogName(name);
    const bodyType = bodyTypeCode ? await prisma.vehicleBodyType.findUnique({ where: { code: bodyTypeCode }, select: { id: true } }) : null;
    return prisma.vehicleCatalogModel.upsert({
      where: { brandId_normalizedName: { brandId, normalizedName } },
      update: {
        name,
        sourceId: marketStatus === "CURRENT" ? sourceId : undefined,
        marketStatus: marketStatus === "CURRENT" ? "CURRENT" : undefined,
        status: "ACTIVE", registralStyle, normalizedStyle: registralStyle ? normalizeCatalogName(registralStyle) : undefined, bodyTypeId: bodyType?.id
      },
      create: { brandId, name, normalizedName, sourceId, marketStatus, status: "ACTIVE", registralStyle, normalizedStyle: registralStyle ? normalizeCatalogName(registralStyle) : undefined, bodyTypeId: bodyType?.id }
    });
  };
  const createModelYear = async (modelId: string, year: number, sourceId: string, yearKind: "MODEL_YEAR" | "REGISTRAL_YEAR" | "SOURCE_REPORTED" | "UNKNOWN" = "MODEL_YEAR") => prisma.vehicleModelYear.upsert({
    where: { modelId_year: { modelId, year } },
    update: { sourceId, yearKind, status: "ACTIVE" },
    create: { modelId, year, yearKind, sourceId, status: "ACTIVE" }
  });
  const addSpec = async (modelYearId: string, key: string, sourceId: string, value: { valueText?: string; valueNumber?: number; unit?: string }) => prisma.vehicleSpecification.upsert({
    where: { modelYearId_key: { modelYearId, key } },
    update: { sourceId, ...value },
    create: { modelYearId, key, sourceId, ...value }
  });
  const createTrim = async (modelId: string, modelYearId: string, name: string, fuelCode: "GASOLINE" | "HYBRID" | "ELECTRIC", sourceId: string, bodyTypeCode?: string) => {
    const normalizedName = normalizeCatalogName(name);
    const fuelType = await prisma.vehicleFuelType.findUniqueOrThrow({ where: { code: fuelCode } });
    const bodyType = bodyTypeCode ? await prisma.vehicleBodyType.findUnique({ where: { code: bodyTypeCode }, select: { id: true } }) : null;
    return prisma.vehicleTrim.upsert({
      where: { modelYearId_normalizedName: { modelYearId, normalizedName } },
      update: { modelId, name, fuelTypeId: fuelType.id, sourceId, bodyTypeId: bodyType?.id, status: "ACTIVE" },
      create: { modelId, modelYearId, name, normalizedName, fuelTypeId: fuelType.id, sourceId, bodyTypeId: bodyType?.id, status: "ACTIVE" }
    });
  };

  const toyotaCurrentModels = [
    ["Corolla", 2027, "SEDAN_4_PUERTAS"], ["Yaris", 2027, undefined], ["Agya", 2027, undefined], ["GR Yaris", 2027, undefined],
    ["Raize", 2027, "SUV_CROSSOVER"], ["Avanza", 2027, "SUV_CROSSOVER"], ["Rush", 2027, "SUV_CROSSOVER"],
    ["Yaris Cross", 2027, "SUV_CROSSOVER"], ["Corolla Cross", 2027, "SUV_CROSSOVER"], ["RAV4", 2027, "SUV_CROSSOVER"],
    ["bZ4X", 2027, "SUV_CROSSOVER"], ["Fortuner", 2027, "SUV_CROSSOVER"], ["Land Cruiser", 2027, "SUV_CROSSOVER"],
    ["Land Cruiser Prado", 2027, "SUV_CROSSOVER"], ["4Runner", 2027, "SUV_CROSSOVER"], ["Hilux", 2027, "PICKUP"],
    ["Land Cruiser Pickup", 2027, "PICKUP"], ["Lite Ace", 2026, "VAN"], ["Hiace", 2026, "VAN"], ["Coaster", 2026, "BUS"],
    ["Land Cruiser Station Wagon", 2027, "SUV_CROSSOVER"]
  ] as const;
  for (const [name, year, bodyTypeCode] of toyotaCurrentModels) {
    const model = await createModel(toyota.id, name, toyotaSourceId, "CURRENT", undefined, bodyTypeCode);
    await createModelYear(model.id, year, toyotaSourceId);
  }
  const toyotaHybridEntries = [
    ["Corolla", "Híbrido", "SEDAN_4_PUERTAS"], ["Yaris Cross", "Híbrido", "SUV_CROSSOVER"],
    ["Corolla Cross", "Híbrido", "SUV_CROSSOVER"], ["RAV4", "Híbrido", "SUV_CROSSOVER"],
    ["Land Cruiser Station Wagon", "Híbrido", "SUV_CROSSOVER"]
  ] as const;
  for (const [modelName, trimName, bodyTypeCode] of toyotaHybridEntries) {
    const model = await createModel(toyota.id, modelName, toyotaSourceId, "CURRENT", undefined, bodyTypeCode);
    const year = await createModelYear(model.id, 2027, toyotaSourceId);
    await createTrim(model.id, year.id, trimName, "HYBRID", toyotaSourceId, bodyTypeCode);
  }
  const toyotaElectric = await createModel(toyota.id, "bZ4X", toyotaSourceId, "CURRENT", undefined, "SUV_CROSSOVER");
  const toyotaElectricYear = await createModelYear(toyotaElectric.id, 2027, toyotaSourceId);
  await createTrim(toyotaElectric.id, toyotaElectricYear.id, "Eléctrico", "ELECTRIC", toyotaSourceId, "SUV_CROSSOVER");

  const bydCurrentModels = ["Seagull", "Dolphin", "Yuan Plus", "Song Plus", "Shark", "Sealion 7", "S1 Pro", "Seal"];
  for (const name of bydCurrentModels) {
    const model = await createModel(byd.id, name, bydSourceId, "CURRENT");
    // The commercial reference confirms presence in Costa Rica, not model year or trim specifications.
    void model;
  }

  const hondaCurrentModels = ["ZR-V", "CR-V Hybrid", "HR-V", "CR-V", "BR-V", "Pilot", "Civic Type R", "Odyssey", "Ridgeline"];
  const honda = await createBrand("Honda", hondaSourceId);
  for (const name of hondaCurrentModels) await createModel(honda.id, name, hondaSourceId, "CURRENT");

  const kiaCurrentModels = ["Carnival", "EV3", "EV5", "EV6", "EV9", "K2500", "K3 Cross", "K3 Sedán", "Picanto", "Seltos", "Soluto", "Sonet", "Sportage", "Tasman"];
  const kia = await createBrand("Kia", kiaSourceId);
  for (const name of kiaCurrentModels) await createModel(kia.id, name, kiaSourceId, "CURRENT");

  const cheryCurrentModels = ["Himla", "Q 100% Eléctrico", "New Tiggo 2 Pro Max", "New Tiggo 4", "New Tiggo 7 Pro", "New Tiggo 7 Pro Max", "New Tiggo 8 Pro", "Tiggo 8 Pro Max", "Tiggo 9"];
  const chery = await createBrand("Chery", cherySourceId);
  for (const name of cheryCurrentModels) await createModel(chery.id, name, cherySourceId, "CURRENT");

  const geelyCurrentModels = ["Okavango", "EX5", "Coolray Neo", "New Cityray", "GX3 Pro", "New Coolray", "Starray", "New Starray", "Geome", "EX5 REEV"];
  const geely = await createBrand("Geely", geelySourceId);
  for (const name of geelyCurrentModels) await createModel(geely.id, name, geelySourceId, "CURRENT");

  const suzukiCurrentModels = ["Jimny 5 Puertas", "Swift", "Dzire", "Across", "XL7 Híbrida", "Fronx Híbrido", "Jimny 3 Puertas", "Celerio", "S-Presso", "APV Panel", "Alto K10", "Eeco", "E-Vitara"];
  const suzuki = await createBrand("Suzuki", suzukiSourceId);
  for (const name of suzukiCurrentModels) await createModel(suzuki.id, name, suzukiSourceId, "CURRENT");

  const nissanCurrentModels = ["Kait", "Magnite", "X-Terra", "X-Trail", "Kicks"];
  const nissan = await createBrand("Nissan", nissanSourceId);
  for (const name of nissanCurrentModels) await createModel(nissan.id, name, nissanSourceId, "CURRENT");

  const corolla = await createModel(toyota.id, "Corolla", moptSourceId, "UNKNOWN", "COROLLA", "SEDAN_4_PUERTAS");
  const corolla2023 = await createModelYear(corolla.id, 2023, moptSourceId, "SOURCE_REPORTED");
  for (const [key, value] of Object.entries({ displacement_cc: { valueNumber: 1800, unit: "cc" }, fuel_type_raw: { valueText: "GAS" }, transmission_raw: { valueText: "AUTOMATICA" }, drivetrain_raw: { valueText: "4X2" }, body_type_registral: { valueText: "SEDAN 4 PUERTAS" }, version_classification_registral: { valueText: "FULL" } })) {
    await addSpec(corolla2023.id, key, moptSourceId, value);
  }
  const corolla2002 = await createModelYear(corolla.id, 2002, moptSourceId, "SOURCE_REPORTED");
  for (const [key, value] of Object.entries({ displacement_cc: { valueNumber: 1600, unit: "cc" }, fuel_type_raw: { valueText: "GAS" }, transmission_raw: { valueText: "MANUAL" }, drivetrain_raw: { valueText: "4X2" }, body_type_registral: { valueText: "SEDAN 4 PUERTAS" } })) {
    await addSpec(corolla2002.id, key, moptSourceId, value);
  }

  const songPro = await createModel(byd.id, "Song Pro EVGL", moptSourceId, "UNKNOWN", "SONG PRO EVGL", "TODO_TERRENO_4_PUERTAS");
  const songPro2022 = await createModelYear(songPro.id, 2022, moptSourceId, "SOURCE_REPORTED");
  for (const [key, value] of Object.entries({ displacement_raw: { valueText: "0", unit: "cc" }, fuel_type_raw: { valueText: "ELE" }, transmission_raw: { valueText: "AUTOMATICA" }, drivetrain_raw: { valueText: "4X2" }, body_type_registral: { valueText: "TODO TERRENO 4 PUERTAS" } })) {
    await addSpec(songPro2022.id, key, moptSourceId, value);
  }
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
