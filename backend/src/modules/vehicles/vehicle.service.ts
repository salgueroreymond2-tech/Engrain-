import { enqueueDomainAgents } from "../agents/contextual.queue";
import type { UserRole, VehicleAccessPermission, VehicleDataSource } from "../../generated/prisma/client";
import { createHash, randomUUID } from "node:crypto";

import { prisma } from "../../lib/prisma";
import { AppError } from "../../shared/errors/app-error";
import { hashRecord } from "../../shared/security/integrity";
import { writeAudit } from "../../shared/services/audit.service";
import { createPrivateEvidenceSignedUrl, deletePrivateEvidence, uploadPrivateEvidence } from "../external-data/supabase-storage";
import { VehicleHistoryAuditService } from "../trust-engine/vehicle-history-audit.service";
import { VEHICLE_PHOTO_MAX_BYTES, vehiclePhotoMatches } from "./vehicle-photo.validation";
import {
  mayManageVehicle,
  resolveVehicleAccess,
  type ResolvedVehicleAccess
} from "./vehicle-access.policy";

type Actor = { id: string; role: UserRole };

type CreateVehicleInput = {
  vin?: string;
  plate?: string;
  make: string;
  model: string;
  year: number;
  mileageKm: number;
  exteriorColor?: string;
  catalogModelYearId?: string;
  catalogTrimId?: string;
  dataSource: VehicleDataSource;
  registeredOrganizationId?: string;
};

type UpdateVehicleInput = Partial<Omit<CreateVehicleInput, "registeredOrganizationId" | "catalogModelYearId" | "catalogTrimId">>;
type GrantInput = {
  granteeUserId?: string;
  organizationId?: string;
  workshopId?: string;
  permission: VehicleAccessPermission;
  expiresAt?: Date;
};

const sourceForVehicleData = (source: VehicleDataSource) => {
  if (source === "OBD2") return "OBD2_DEVICE" as const;
  if (source === "WORKSHOP" || source === "DEALERSHIP") return "WORKSHOP_RECORDED" as const;
  return "OWNER_DECLARED" as const;
};

const targetFromGrantInput = (input: GrantInput): { targetKey: string; data: GrantInput } => {
  const targets = [
    input.granteeUserId ? `user:${input.granteeUserId}` : undefined,
    input.organizationId ? `organization:${input.organizationId}` : undefined,
    input.workshopId ? `workshop:${input.workshopId}` : undefined
  ].filter((target): target is string => Boolean(target));

  if (targets.length !== 1) {
    throw new AppError(422, "VALIDATION_ERROR", "Exactly one vehicle access target is required.");
  }
  return { targetKey: targets[0], data: input };
};

export const authorizedVehicle = async (id: string, actor: Actor) => {
  const vehicle = await prisma.vehicle.findUnique({
    where: { id },
    include: {
      ownerships: { where: { isCurrent: true }, select: { userId: true, organizationId: true } },
      accessGrants: {
        select: {
          granteeUserId: true,
          organizationId: true,
          workshopId: true,
          permission: true,
          status: true,
          expiresAt: true,
          workshop: { select: { id: true, organizationId: true } }
        }
      }
    }
  });
  if (!vehicle) {
    throw new AppError(404, "VEHICLE_NOT_FOUND", "The requested vehicle does not exist.");
  }

  const memberships = await prisma.organizationMember.findMany({
    where: { userId: actor.id },
    select: { organizationId: true, status: true }
  });
  const access = resolveVehicleAccess({
    actorId: actor.id,
    actorRole: actor.role,
    currentOwnerUserIds: vehicle.ownerships.flatMap((ownership) => ownership.userId ? [ownership.userId] : []),
    currentOwnerOrganizationIds: vehicle.ownerships.flatMap((ownership) => ownership.organizationId ? [ownership.organizationId] : []),
    memberships,
    grants: vehicle.accessGrants.map((grant) => ({
      ...grant,
      workshopId: grant.workshopId,
      status: grant.status
    })),
    workshops: vehicle.accessGrants.flatMap((grant) => grant.workshop ? [grant.workshop] : [])
  });

  if (!access) {
    throw new AppError(404, "VEHICLE_NOT_FOUND", "The requested vehicle does not exist.");
  }

  return { vehicle, access };
};

const serializeVehicle = <T extends { ownerships?: unknown; accessGrants?: unknown; photoStorageKey?: string | null; photoMimeType?: string | null; photoUploadedAt?: Date | null; photoSha256?: string | null }>(vehicle: T) => {
  const { ownerships: _ownerships, accessGrants: _accessGrants, photoStorageKey, photoSha256: _photoSha256, ...publicVehicle } = vehicle;
  return { ...publicVehicle, hasPhoto: Boolean(photoStorageKey) };
};

const imageExtension = (mimeType: string) => mimeType === "image/jpeg" ? "jpg" : mimeType === "image/png" ? "png" : "webp";

export const vehicleService = {
  async list(actor: Actor) {
    const [vehicles, memberships] = await Promise.all([
      prisma.vehicle.findMany({
        where: { status: { not: "ARCHIVED" } },
        include: {
          ownerships: { where: { isCurrent: true }, select: { userId: true, organizationId: true } },
          accessGrants: {
            select: {
              granteeUserId: true,
              organizationId: true,
              workshopId: true,
              permission: true,
              status: true,
              expiresAt: true,
              workshop: { select: { id: true, organizationId: true } }
            }
          }
        },
        orderBy: { updatedAt: "desc" }
      }),
      prisma.organizationMember.findMany({ where: { userId: actor.id }, select: { organizationId: true, status: true } })
    ]);

    return vehicles
      .filter((vehicle) => resolveVehicleAccess({
        actorId: actor.id,
        actorRole: actor.role,
        currentOwnerUserIds: vehicle.ownerships.flatMap((ownership) => ownership.userId ? [ownership.userId] : []),
        currentOwnerOrganizationIds: vehicle.ownerships.flatMap((ownership) => ownership.organizationId ? [ownership.organizationId] : []),
        memberships,
        grants: vehicle.accessGrants,
        workshops: vehicle.accessGrants.flatMap((grant) => grant.workshop ? [grant.workshop] : [])
      }))
      .map(serializeVehicle);
  },

  async getById(id: string, actor: Actor) {
    const { vehicle } = await authorizedVehicle(id, actor);
    return serializeVehicle(vehicle);
  },

  async create(actor: Actor, input: CreateVehicleInput, requestId?: string) {
    return prisma.$transaction(async (transaction) => {
      let catalogModelYearId: string | undefined;
      let catalogTrimId: string | undefined;
      if (input.catalogModelYearId) {
        const modelYear = await transaction.vehicleModelYear.findFirst({
          where: { id: input.catalogModelYearId, year: input.year, yearKind: "MODEL_YEAR", status: "ACTIVE", model: { status: "ACTIVE", brand: { status: "ACTIVE" } } },
          include: { model: { include: { brand: true } } }
        });
        if (!modelYear) throw new AppError(422, "CATALOG_YEAR_MISMATCH", "The selected catalog year is not an active model year for this vehicle.");
        if (modelYear.model.name.toLocaleLowerCase() !== input.model.toLocaleLowerCase() || modelYear.model.brand.name.toLocaleLowerCase() !== input.make.toLocaleLowerCase()) {
          throw new AppError(422, "CATALOG_MODEL_MISMATCH", "The selected catalog entry does not match the vehicle make and model.");
        }
        catalogModelYearId = modelYear.id;
        if (input.catalogTrimId) {
          const trim = await transaction.vehicleTrim.findFirst({ where: { id: input.catalogTrimId, modelYearId: modelYear.id, status: "ACTIVE" }, select: { id: true } });
          if (!trim) throw new AppError(422, "CATALOG_TRIM_MISMATCH", "The selected trim does not belong to the selected model year.");
          catalogTrimId = trim.id;
        }
      } else if (input.catalogTrimId) {
        throw new AppError(422, "CATALOG_YEAR_REQUIRED", "A catalog model year must be selected before selecting a trim.");
      }
      const vehicle = await transaction.vehicle.create({
        data: {
          ...input,
          catalogModelYearId,
          catalogTrimId,
          ...(catalogModelYearId ? { catalogMatchStatus: "CONFIRMED", catalogLinkedAt: new Date(), catalogLinkedById: actor.id } : {})
        }
      });
      await transaction.vehicleOwnership.create({
        data: { vehicleId: vehicle.id, userId: actor.id, ownerKind: "USER", isCurrent: true }
      });
      const source = sourceForVehicleData(vehicle.dataSource);
      const contentHash = hashRecord({ vehicleId: vehicle.id, plate: vehicle.plate, vin: vehicle.vin, make: vehicle.make, model: vehicle.model, year: vehicle.year, mileageKm: vehicle.mileageKm, exteriorColor: vehicle.exteriorColor, catalogModelYearId: vehicle.catalogModelYearId, catalogTrimId: vehicle.catalogTrimId, source });
      await transaction.vehicleEvent.create({
        data: {
          vehicleId: vehicle.id,
          type: "VEHICLE_REGISTERED",
          source,
          authorUserId: actor.id,
          organizationId: vehicle.registeredOrganizationId,
          summary: vehicle.vin ? `Vehicle registered with VIN ${vehicle.vin}` : "Vehicle registered with plate; VIN not provided",
          identityStatus: "DECLARED",
          integrityStatus: "FINALIZED",
          contentHash,
          finalizedHash: hashRecord({ contentHash, version: 1 }),
          finalizedAt: new Date()
        }
      });
      await VehicleHistoryAuditService.append(transaction, { vehicleId: vehicle.id, actorUserId: actor.id, organizationId: vehicle.registeredOrganizationId ?? undefined, action: "VEHICLE_REGISTERED", entityType: "Vehicle", entityId: vehicle.id, snapshotHash: contentHash });
      await writeAudit(
        {
          actorUserId: actor.id,
          vehicleId: vehicle.id,
          action: "CREATE",
          entityType: "Vehicle",
          entityId: vehicle.id,
          requestId,
          metadata: { vin: vehicle.vin, dataSource: vehicle.dataSource }
        },
        transaction
      );
      await enqueueDomainAgents(transaction, { type: "VEHICLE_CREATED", actor, vehicleId: vehicle.id, eventId: vehicle.id });
      return vehicle;
    });
  },

  async update(id: string, actor: Actor, input: UpdateVehicleInput, requestId?: string, options?: { expectedPlate?: string; vinSource?: "EGOBYTES_REGISTRY" }) {
    const { vehicle: previous, access } = await authorizedVehicle(id, actor);
    if (!mayManageVehicle(access)) {
      throw new AppError(403, "FORBIDDEN", "You do not have permission to update this vehicle.");
    }
    if (input.mileageKm !== undefined && input.mileageKm !== previous.mileageKm) {
      throw new AppError(422, "USE_MILEAGE_LOG_ENDPOINT", "Vehicle mileage must be updated through POST /api/v1/vehicles/:id/mileage-logs so the reading is attributed and checked chronologically.");
    }
    if (input.vin !== undefined && previous.vin !== null) {
      throw new AppError(409, "VIN_ALREADY_REGISTERED", "The VIN is already registered and cannot be changed through this endpoint.");
    }
    if (options?.expectedPlate !== undefined && previous.plate !== options.expectedPlate) {
      throw new AppError(409, "VEHICLE_PLATE_CHANGED", "The vehicle plate changed during the consultation.");
    }
    const changedFields = Object.keys(input).filter((key) => key !== "mileageKm").sort();
    return prisma.$transaction(async (transaction) => {
      if (input.vin !== undefined) {
        const updated = await transaction.vehicle.updateMany({ where: { id, vin: null, ...(options?.expectedPlate !== undefined ? { plate: options.expectedPlate } : {}) }, data: input });
        if (updated.count !== 1) throw new AppError(409, "VIN_ALREADY_REGISTERED", "The VIN was already registered.");
      } else {
        await transaction.vehicle.update({ where: { id }, data: input });
      }
      const vehicle = await transaction.vehicle.findUniqueOrThrow({ where: { id } });
      const snapshotHash = hashRecord({ vehicleId: id, changedFields, before: { vin: previous.vin, plate: previous.plate, make: previous.make, model: previous.model, year: previous.year, exteriorColor: previous.exteriorColor }, after: { vin: vehicle.vin, plate: vehicle.plate, make: vehicle.make, model: vehicle.model, year: vehicle.year, exteriorColor: vehicle.exteriorColor } });
      await VehicleHistoryAuditService.append(transaction, { vehicleId: id, actorUserId: actor.id, action: "VEHICLE_UPDATED", entityType: "Vehicle", entityId: id, snapshotHash });
      await writeAudit({ actorUserId: actor.id, vehicleId: id, action: "UPDATE", entityType: "Vehicle", entityId: id, requestId, metadata: { changedFields, ...(options?.vinSource ? { vinSource: options.vinSource } : {}) } }, transaction);
      return vehicle;
    });
  },

  async archive(id: string, actor: Actor, requestId?: string) {
    const { access } = await authorizedVehicle(id, actor);
    if (!mayManageVehicle(access)) {
      throw new AppError(403, "FORBIDDEN", "You do not have permission to archive this vehicle.");
    }
    await prisma.$transaction(async (transaction) => {
      const vehicle = await transaction.vehicle.update({ where: { id }, data: { status: "ARCHIVED" } });
      const snapshotHash = hashRecord({ vehicleId: id, status: vehicle.status, archivedAt: vehicle.updatedAt });
      await VehicleHistoryAuditService.append(transaction, { vehicleId: id, actorUserId: actor.id, action: "VEHICLE_ARCHIVED", entityType: "Vehicle", entityId: id, snapshotHash });
      await writeAudit({ actorUserId: actor.id, vehicleId: id, action: "UPDATE", entityType: "Vehicle", entityId: id, requestId, metadata: { status: "ARCHIVED" } }, transaction);
    });
  },

  async grantAccess(id: string, actor: Actor, input: GrantInput, requestId?: string) {
    const { access } = await authorizedVehicle(id, actor);
    if (!mayManageVehicle(access)) {
      throw new AppError(403, "FORBIDDEN", "You do not have permission to grant vehicle access.");
    }
    const { targetKey, data } = targetFromGrantInput(input);
    return prisma.$transaction(async (transaction) => {
      const grant = await transaction.vehicleAccessGrant.upsert({
        where: { vehicleId_targetKey: { vehicleId: id, targetKey } },
        create: { vehicleId: id, targetKey, ...data, grantedById: actor.id, status: "ACTIVE" },
        update: { ...data, grantedById: actor.id, status: "ACTIVE", revokedAt: null }
      });
      const targetKeyHash = hashRecord(targetKey);
      const contentHash = hashRecord({ grantId: grant.id, targetKeyHash, permission: grant.permission, expiresAt: grant.expiresAt });
      const event = await transaction.vehicleEvent.create({
        data: {
          vehicleId: id,
          type: "ACCESS_GRANTED",
          source: "OWNER_DECLARED",
          authorUserId: actor.id,
          summary: `Vehicle access granted with ${grant.permission} permission`,
          identityStatus: "DECLARED",
          integrityStatus: "FINALIZED",
          contentHash,
          finalizedHash: hashRecord({ contentHash, grantId: grant.id, permission: grant.permission, status: grant.status }),
          finalizedAt: new Date(),
          metadata: { targetKind: targetKey.split(":", 1)[0], targetKeyHash, permission: grant.permission, expiresAt: grant.expiresAt?.toISOString() ?? null }
        }
      });
      await VehicleHistoryAuditService.append(transaction, { vehicleId: id, actorUserId: actor.id, action: "ACCESS_GRANTED", entityType: "VehicleAccessGrant", entityId: grant.id, snapshotHash: contentHash });
      await writeAudit({ actorUserId: actor.id, vehicleId: id, action: "ACCESS_GRANTED", entityType: "VehicleAccessGrant", entityId: grant.id, requestId, metadata: { targetKind: targetKey.split(":", 1)[0], targetKeyHash, permission: grant.permission, eventId: event.id } }, transaction);
      return grant;
    });
  },

  async timeline(id: string, actor: Actor) {
    await authorizedVehicle(id, actor);
    const [maintenanceRecords, diagnosticScans, mileageLogs] = await Promise.all([
      prisma.maintenanceRecord.findMany({
        where: { vehicleId: id },
        include: { procedures: true, parts: true },
        orderBy: { performedAt: "desc" }
      }),
      prisma.diagnosticScan.findMany({
        where: { vehicleId: id },
        include: { troubleCodes: true },
        orderBy: { scannedAt: "desc" }
      }),
      prisma.vehicleMileageLog.findMany({ where: { vehicleId: id }, orderBy: { recordedAt: "desc" } })
    ]);
    return { maintenanceRecords, diagnosticScans, mileageLogs };
  },

  async uploadPhoto(id: string, actor: Actor, input: { bytes: Buffer; fileName: string; mimeType: "image/jpeg" | "image/png" | "image/webp" }, requestId?: string) {
    const { vehicle, access } = await authorizedVehicle(id, actor);
    if (!mayManageVehicle(access)) throw new AppError(403, "FORBIDDEN", "MANAGE access is required to change the vehicle photo.");
    if (input.bytes.length === 0 || input.bytes.length > VEHICLE_PHOTO_MAX_BYTES) throw new AppError(input.bytes.length > VEHICLE_PHOTO_MAX_BYTES ? 413 : 422, "INVALID_VEHICLE_PHOTO_SIZE", "The vehicle photo must be between 1 byte and 10 MB.");
    if (!vehiclePhotoMatches(input.mimeType, input.bytes)) throw new AppError(422, "VEHICLE_PHOTO_CONTENT_TYPE_MISMATCH", "The image bytes do not match the declared file type.");
    const sha256 = createHash("sha256").update(input.bytes).digest("hex");
    const storageKey = `vehicle-photos/${id}/${randomUUID()}.${imageExtension(input.mimeType)}`;
    await uploadPrivateEvidence(storageKey, input.bytes, input.mimeType);
    try {
      const updated = await prisma.$transaction(async (transaction) => {
        const saved = await transaction.vehicle.update({ where: { id }, data: { photoStorageKey: storageKey, photoMimeType: input.mimeType, photoSha256: sha256, photoUploadedAt: new Date() } });
        await VehicleHistoryAuditService.append(transaction, { vehicleId: id, actorUserId: actor.id, action: "VEHICLE_PHOTO_UPDATED", entityType: "Vehicle", entityId: id, snapshotHash: hashRecord({ vehicleId: id, photoSha256: sha256, mimeType: input.mimeType }) });
        await writeAudit({ actorUserId: actor.id, vehicleId: id, action: "UPDATE", entityType: "VehiclePhoto", entityId: id, requestId, metadata: { sha256, mimeType: input.mimeType, sizeBytes: input.bytes.length } }, transaction);
        return saved;
      });
      if (vehicle.photoStorageKey) await deletePrivateEvidence(vehicle.photoStorageKey).catch(() => undefined);
      return { vehicleId: id, hasPhoto: true, mimeType: updated.photoMimeType, sha256, uploadedAt: updated.photoUploadedAt };
    } catch (error) {
      await deletePrivateEvidence(storageKey).catch(() => undefined);
      throw error;
    }
  },

  async getPhoto(id: string, actor: Actor, requestId?: string) {
    const { vehicle } = await authorizedVehicle(id, actor);
    if (!vehicle.photoStorageKey) throw new AppError(404, "VEHICLE_PHOTO_NOT_FOUND", "No owner photo has been uploaded for this vehicle.");
    const link = await createPrivateEvidenceSignedUrl(vehicle.photoStorageKey);
    await writeAudit({ actorUserId: actor.id, vehicleId: id, action: "VEHICLE_PHOTO_VIEWED", entityType: "VehiclePhoto", entityId: id, requestId, metadata: { expiresAt: link.expiresAt.toISOString() } });
    return { ...link, mimeType: vehicle.photoMimeType, uploadedAt: vehicle.photoUploadedAt };
  },

  async deletePhoto(id: string, actor: Actor, requestId?: string) {
    const { vehicle, access } = await authorizedVehicle(id, actor);
    if (!mayManageVehicle(access)) throw new AppError(403, "FORBIDDEN", "MANAGE access is required to remove the vehicle photo.");
    if (!vehicle.photoStorageKey) return;
    await prisma.$transaction(async (transaction) => {
      await transaction.vehicle.update({ where: { id }, data: { photoStorageKey: null, photoMimeType: null, photoSha256: null, photoUploadedAt: null } });
      await VehicleHistoryAuditService.append(transaction, { vehicleId: id, actorUserId: actor.id, action: "VEHICLE_PHOTO_REMOVED", entityType: "Vehicle", entityId: id, snapshotHash: hashRecord({ vehicleId: id, removedSha256: vehicle.photoSha256 }) });
      await writeAudit({ actorUserId: actor.id, vehicleId: id, action: "UPDATE", entityType: "VehiclePhoto", entityId: id, requestId, metadata: { removed: true, sha256: vehicle.photoSha256 } }, transaction);
    });
    await deletePrivateEvidence(vehicle.photoStorageKey).catch(() => undefined);
  },

  async accessFor(id: string, actor: Actor): Promise<ResolvedVehicleAccess> {
    const { access } = await authorizedVehicle(id, actor);
    return access;
  }
};
