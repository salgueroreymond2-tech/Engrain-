import { createHash } from "node:crypto";
import type { RequestHandler } from "express";
import { z } from "zod";

import { prisma } from "../../lib/prisma";
import { AppError } from "../../shared/errors/app-error";
import { writeAudit } from "../../shared/services/audit.service";
import { asyncHandler } from "../../shared/utils/async-handler";
import { mayManageVehicle } from "../vehicles/vehicle-access.policy";
import { vehicleService } from "../vehicles/vehicle.service";
import { decodeVinWithVpic } from "./vpic-vin";

export const emptyVinDecodeRequestSchema = z.object({}).strict();

const validVin = /^[A-HJ-NPR-Z0-9]{17}$/;
const fail = async (input: { actorId: string; vehicleId: string; requestId?: string; code: string }) => {
  await writeAudit({
    actorUserId: input.actorId,
    vehicleId: input.vehicleId,
    action: "CREATE",
    entityType: "ExternalVinDecode",
    entityId: input.vehicleId,
    requestId: input.requestId,
    metadata: { provider: "NHTSA_VPIC", outcome: "FAILED", errorCode: input.code }
  });
};

export const decodeVehicleVin: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const actor = response.locals.auth!;
  const access = await vehicleService.accessFor(id, actor);
  if (!mayManageVehicle(access)) throw new AppError(404, "VEHICLE_NOT_FOUND", "Vehicle not found.");

  const vehicle = await prisma.vehicle.findUnique({ where: { id }, select: { id: true, vin: true, year: true } });
  if (!vehicle) throw new AppError(404, "VEHICLE_NOT_FOUND", "Vehicle not found.");
  if (!vehicle.vin || !validVin.test(vehicle.vin)) {
    throw new AppError(422, "VEHICLE_VIN_INVALID", "A valid 17-character VIN is required before decoding.");
  }

  let result;
  try {
    result = await decodeVinWithVpic(vehicle.vin, vehicle.year);
  } catch (error) {
    const providerCode = error instanceof Error ? error.message : "NHTSA_UNAVAILABLE";
    await fail({ actorId: actor.id, vehicleId: id, requestId: response.locals.requestId, code: providerCode });
    const rateLimited = providerCode === "NHTSA_HTTP_429";
    const timedOut = providerCode === "NHTSA_TIMEOUT";
    throw new AppError(rateLimited ? 503 : 502, rateLimited ? "VIN_PROVIDER_RATE_LIMITED" : timedOut ? "VIN_PROVIDER_TIMEOUT" : "VIN_PROVIDER_UNAVAILABLE", rateLimited ? "NHTSA vPIC is rate limiting requests. Try again later." : timedOut ? "NHTSA vPIC did not respond in time." : "Could not retrieve VIN data from NHTSA vPIC.");
  }

  const vinHash = createHash("sha256").update(vehicle.vin).digest("hex");
  await writeAudit({
    actorUserId: actor.id,
    vehicleId: id,
    action: "CREATE",
    entityType: "ExternalVinDecode",
    entityId: id,
    requestId: response.locals.requestId,
    metadata: {
      provider: "NHTSA_VPIC",
      outcome: result.status,
      vinHash,
      decodedFieldCount: [result.make, result.model, result.modelYear, result.bodyClass, result.manufacturer, result.engineCylinders, result.displacementL, result.fuelTypePrimary, result.plantCountry].filter(Boolean).length
    }
  });

  response.setHeader("Cache-Control", "private, no-store");
  response.status(200).json({
    success: true,
    data: {
      provider: "NHTSA vPIC",
      sourceUrl: "https://vpic.nhtsa.dot.gov/api/",
      queriedAt: new Date().toISOString(),
      requestedModelYear: vehicle.year,
      ...result,
      limitation: "Manufacturer-reported VIN decoding only. It does not verify ownership, Costa Rican registry status, accidents, taxes, inspections, fines, maintenance, or mechanical condition."
    }
  });
});
