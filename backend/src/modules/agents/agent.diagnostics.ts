import type { UserRole } from "../../generated/prisma/client";
import { prisma } from '../../lib/prisma';
import { vehicleService } from '../vehicles/vehicle.service';
import { diagnosticCatalogService } from '../ai/diagnostic-catalog.service';
import { AppError } from '../../shared/errors/app-error';

/** Consulta acotada; excluye simulaciones y nunca interpreta códigos como diagnóstico. */
export const getAuthorizedDiagnostics = async (vehicleId: string, actor: { id: string; role: UserRole }) => {
  await vehicleService.accessFor(vehicleId, actor);
  const vehicle = await prisma.vehicle.findUnique({ where: { id: vehicleId }, select: { isSimulated: true } });
  if (!vehicle) throw new AppError(404, 'VEHICLE_NOT_FOUND', 'El vehículo no está disponible.');
  if (vehicle.isSimulated) return { scans: [], excludedSimulated: 0, totalReal: 0, truncated: false, isSimulated: true };
  const realWhere = { vehicleId, isSimulated: false, recordSource: { not: 'SIMULATED' as const } };
  const [rows, totalReal, excludedSimulated] = await Promise.all([
    prisma.diagnosticScan.findMany({
      where: realWhere,
      select: { id: true, scannedAt: true, status: true, physicalConnectionVerified: true,
        troubleCodes: { select: { code: true, severity: true, status: true }, orderBy: { code: 'asc' }, take: 21 } },
      orderBy: { scannedAt: 'desc' }, take: 12
    }),
    prisma.diagnosticScan.count({ where: realWhere }),
    prisma.diagnosticScan.count({ where: { vehicleId, OR: [{ isSimulated: true }, { recordSource: 'SIMULATED' }] } })
  ]);
  const codes = [...new Set(rows.flatMap((row) => row.troubleCodes.slice(0, 20).map((code) => code.code)))];
  const catalog = await diagnosticCatalogService.findByCodes(codes);
  const catalogByCode = new Map(catalog.filter((entry) => !entry.isDemo).map((entry) => [entry.code, entry]));
  const scans = rows.map((row) => ({
    id: row.id, scannedAt: row.scannedAt.toISOString(), status: row.status,
    physicalConnectionVerified: row.physicalConnectionVerified, codesTruncated: row.troubleCodes.length > 20,
    troubleCodes: row.troubleCodes.slice(0, 20).map((code) => {
      const entry = catalogByCode.get(code.code.toUpperCase());
      return { ...code, description: null, catalog: entry ? { title: entry.title.slice(0, 160), sourceName: entry.sourceName.slice(0, 160), reviewStatus: entry.reviewStatus } : null };
    })
  }));
  return { scans, excludedSimulated, totalReal, truncated: totalReal > scans.length, isSimulated: false };
};
