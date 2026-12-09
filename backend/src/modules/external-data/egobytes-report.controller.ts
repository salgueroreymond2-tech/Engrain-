import { randomBytes } from "node:crypto";
import type { RequestHandler } from "express";
import { z } from "zod";
import { env } from "../../config/env";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../shared/errors/app-error";
import { writeAudit } from "../../shared/services/audit.service";
import { asyncHandler } from "../../shared/utils/async-handler";
import { mayManageVehicle } from "../vehicles/vehicle-access.policy";
import { vehicleService } from "../vehicles/vehicle.service";
import { updateVehicleSchema } from "../vehicles/vehicle.schemas";
import { renderVehicleStudyPdf } from "../vehicle-studies/vehicle-study.pdf";
import { fetchEgobytesReport, type EgobytesData } from "./egobytes-report";
import { readSavedReport, saveReport, type SavedEgobytesReport } from "./egobytes-report-cache";

export const egobytesQuerySchema = z.object({ plateClass: z.enum(["particular", "CL", "MOT"]) }).strict();
export const egobytesPdfSchema = z.object({ reportId: z.string().regex(/^[a-f0-9]{64}$/) }).strict();
export const egobytesSyncVinSchema = z.object({}).strict();
const classPlate = (value: string, plateClass: string) => {
  let normalized = value.toUpperCase().replace(/[\s-]/g, "");
  if (plateClass === "CL") normalized = normalized.replace(/^CL/, "");
  if (plateClass === "MOT") normalized = normalized.replace(/^(MOT|M)/, "");
  return normalized;
};
const managed = async (id: string, actor: { id: string; role: import("../../generated/prisma/client").UserRole }) => {
  const access = await vehicleService.accessFor(id, actor);
  if (!mayManageVehicle(access)) throw new AppError(404, "VEHICLE_NOT_FOUND", "Vehículo no encontrado.");
  const vehicle = await prisma.vehicle.findUnique({ where: { id }, select: { id: true, plate: true, vin: true } });
  if (!vehicle) throw new AppError(404, "VEHICLE_NOT_FOUND", "Vehículo no encontrado.");
  return vehicle;
};

const publicReport = (report: SavedEgobytesReport) => ({ reportId: report.reportId, checkedAt: report.checkedAt, source: "Egobytes", report: report.data.datos, completeness: report.data.completitud ?? null, charged: report.data.cobrada ?? null, plateClass: report.plateClass });

type ReportVehicle = { id: string; plate: string | null; vin: string | null };
type VinState = { vinSaveStatus: "PENDING_SAVE" | "SAVED" | "ALREADY_SET" | "NOT_AVAILABLE" | "INVALID" | "CONFLICT" | "SAVE_FAILED"; savedVin?: string };
function reportVinState(vehicle: ReportVehicle, returnedVin: string | null | undefined): VinState {
  if (!returnedVin) return { vinSaveStatus: vehicle.vin ? "ALREADY_SET" : "NOT_AVAILABLE" };
  const parsed = updateVehicleSchema.safeParse({ vin: returnedVin });
  if (!parsed.success || !parsed.data.vin) return { vinSaveStatus: "INVALID" };
  if (vehicle.vin) return vehicle.vin.toUpperCase() === parsed.data.vin
    ? { vinSaveStatus: "ALREADY_SET", savedVin: vehicle.vin }
    : { vinSaveStatus: "CONFLICT" };
  return { vinSaveStatus: "PENDING_SAVE" };
}

async function persistReportVin(vehicle: ReportVehicle, actor: Parameters<typeof vehicleService.update>[1], returnedVin: string | null | undefined, requestId?: string): Promise<VinState> {
  const state = reportVinState(vehicle, returnedVin);
  if (state.vinSaveStatus !== "PENDING_SAVE") return state;
  // Source validation above and the conditional update prevent replacing an existing VIN.
  const vin = returnedVin!.trim().toUpperCase();
  try {
    await vehicleService.update(vehicle.id, actor, { vin }, requestId, { expectedPlate: vehicle.plate!, vinSource: "EGOBYTES_REGISTRY" });
    return { vinSaveStatus: "SAVED", savedVin: vin };
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? error.code : undefined;
    if (code === "VIN_ALREADY_REGISTERED") {
      const current = await managed(vehicle.id, actor);
      if (current.plate === vehicle.plate && current.vin === vin) return { vinSaveStatus: "ALREADY_SET", savedVin: vin };
    }
    return { vinSaveStatus: code === "P2002" || code === "VIN_ALREADY_REGISTERED" || code === "VEHICLE_PLATE_CHANGED" ? "CONFLICT" : "SAVE_FAILED" };
  }
}

export const getEgobytesReport: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const vehicle = await managed(id, response.locals.auth!);
  const saved = await readSavedReport(id);
  const matches = saved && vehicle.plate && classPlate(vehicle.plate, saved.plateClass) === saved.plate;
  response.setHeader("Cache-Control", "no-store");
  response.status(200).json({ success: true, data: { saved: matches ? { ...publicReport(saved), ...reportVinState(vehicle, saved.data.datos.vehiculo?.vin) } : null } });
});

// Synchronize an authenticated saved report; never perform a new paid provider query.
export const syncSavedEgobytesVin: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const actor = response.locals.auth!;
  const vehicle = await managed(id, actor);
  const saved = await readSavedReport(id);
  const providerPlate = saved?.data.datos.vehiculo?.placa;
  if (!saved || !vehicle.plate || !providerPlate || classPlate(vehicle.plate, saved.plateClass) !== saved.plate || classPlate(providerPlate, saved.plateClass) !== saved.plate) {
    throw new AppError(409, "REPORT_IDENTITY_MISMATCH", "No hay un informe guardado que corresponda a la placa actual.");
  }
  const state = await persistReportVin(vehicle, actor, saved.data.datos.vehiculo?.vin, response.locals.requestId);
  response.setHeader("Cache-Control", "no-store");
  response.status(200).json({ success: true, data: state });
});

export const createEgobytesReport: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const actor = response.locals.auth!;
  const vehicle = await managed(id, actor);
  if (!env.EGOBYTES_ENABLED || !env.EGOBYTES_API_KEY) throw new AppError(503, "PROVIDER_NOT_CONFIGURED", "La consulta de Egobytes aún no está habilitada.");
  if (!vehicle.plate) throw new AppError(422, "VEHICLE_PLATE_REQUIRED", "El vehículo necesita una placa.");
  const plateClass = request.body.plateClass as "particular" | "CL" | "MOT";
  const plate = classPlate(vehicle.plate, plateClass);
  if (!/^[A-Z0-9]{1,10}$/.test(plate) || plate.startsWith("DEMO")) throw new AppError(422, "INVALID_PLATE", "La placa no tiene un formato compatible.");
  // Check private storage and encryption before making a potentially paid query.
  await readSavedReport(id);
  let data: EgobytesData;
  try { data = await fetchEgobytesReport(plate, plateClass, env.EGOBYTES_API_KEY); }
  catch (error) {
    const reason = error instanceof Error ? error.message : "PROVIDER_UNAVAILABLE";
    const message = reason === "PROVIDER_HTTP_404" ? "El proveedor no encontró la placa. La consulta podría descontar saldo." : reason === "PROVIDER_HTTP_402" ? "El proveedor informa que no hay saldo disponible." : "No se pudo completar la consulta con Egobytes.";
    throw new AppError(502, "PROVIDER_QUERY_FAILED", message);
  }
  const returnedPlate = data.datos.vehiculo?.placa;
  if (!returnedPlate || classPlate(returnedPlate, plateClass) !== plate) throw new AppError(502, "PROVIDER_PLATE_MISMATCH", "No se pudo verificar que la respuesta corresponda a esta placa.");
  const returnedVin = data.datos.vehiculo?.vin;
  if (vehicle.vin && returnedVin && vehicle.vin.toUpperCase() !== returnedVin.toUpperCase()) throw new AppError(409, "VEHICLE_IDENTITY_MISMATCH", "El VIN registrado difiere del informado por la fuente. Revisá los datos antes de continuar.");
  const vinState = await persistReportVin(vehicle, actor, returnedVin, response.locals.requestId);
  const checkedAt = new Date().toISOString();
  const current = await managed(id, actor);
  if (!current.plate || current.plate !== vehicle.plate) throw new AppError(409, "VEHICLE_PLATE_CHANGED", "La placa cambió durante la consulta; no se guardó el informe.");
  await writeAudit({ actorUserId: actor.id, vehicleId: id, action: "CREATE", entityType: "EgobytesReport", entityId: id, requestId: response.locals.requestId, metadata: { provider: "EGOBYTES", complete: data.completitud ?? null } });
  const reportId = randomBytes(32).toString("hex");
  const saved: SavedEgobytesReport = { reportId, checkedAt, plate, plateClass, data };
  await saveReport(id, saved);
  response.setHeader("Cache-Control", "no-store");
  response.status(200).json({ success: true, data: { ...publicReport(saved), ...vinState } });
});

export const downloadEgobytesReport: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const actor = response.locals.auth!;
  const vehicle = await managed(id, actor);
  const report = await readSavedReport(id);
  if (!report || report.reportId !== request.body.reportId || !vehicle.plate || classPlate(vehicle.plate, report.plateClass) !== report.plate) throw new AppError(404, "REPORT_NOT_FOUND", "El reporte ya no está disponible. Actualizá la información.");
  const d = report.data.datos;
  const reportSections = [
    { key: "OWNER", label: "Titulares registrales", result: d.propietarios ?? null },
    { key: "MOTOR", label: "Motor", result: d.motor ?? null },
    { key: "REGISTRY", label: "Registro Nacional: gravamenes, anotaciones, levantamientos e infracciones registrales", result: { gravamenes: d.gravamenes ?? null, anotaciones: d.anotaciones ?? null, levantamientos: d.levantamientos ?? null, infracciones_registrales: d.infracciones ?? null } },
    { key: "TAX", label: "Hacienda: valor fiscal informado por el Registro", result: d.vehiculo?.valor_hacienda ?? null },
    { key: "DEKRA", label: "Vencimiento informado por DEKRA", result: d.vencimiento_dekra ?? null },
    { key: "ESTIMATES", label: "Estimaciones de marchamo y traspaso, no montos oficiales", result: d.estimaciones ?? null }
  ].map((section) => ({ ...section, status: "CONSULTADO", source: "Egobytes", checkedAt: report.checkedAt }));
  const pdf = renderVehicleStudyPdf({ status: report.data.completitud ?? "NO DECLARADO", isSimulated: false, createdAt: report.checkedAt, vehicle: { make: d.vehiculo?.marca, model: d.vehiculo?.estilo, year: d.vehiculo?.ano_fabricacion, vin: d.vehiculo?.vin, plate: report.plate }, sections: reportSections, limitations: ["Datos consultados mediante Egobytes; no es una certificacion registral.", "Las infracciones registrales no equivalen a una consulta de multas a COSEVI.", "Montos de marchamo y traspaso son estimaciones, no liquidaciones; pueden excluir recargos y multas.", "Un dato no disponible no demuestra que no exista. La titularidad registral debe confirmarse en el Registro.", "El estado SIN_CONFIRMAR de DEKRA requiere verificacion con la fuente."] });
  await writeAudit({ actorUserId: actor.id, vehicleId: id, action: "CREATE", entityType: "EgobytesReportDownload", entityId: id, requestId: response.locals.requestId, metadata: { provider: "EGOBYTES" } });
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("Content-Type", "application/pdf");
  response.setHeader("Content-Disposition", "attachment; filename=\"engrain-reporte-vehicular.pdf\"");
  response.status(200).end(pdf);
});
