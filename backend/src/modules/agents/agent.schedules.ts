import type { UserRole } from "../../generated/prisma/client";
import { prisma } from '../../lib/prisma';
import { AppError } from '../../shared/errors/app-error';
import { vehicleService } from '../vehicles/vehicle.service';

/** Consulta de sólo lectura; no envía recordatorios ni crea mantenimientos. */
export const getAuthorizedSchedules = async (vehicleId: string, actor: { id: string; role: UserRole }) => {
  await vehicleService.accessFor(vehicleId, actor);
  const vehicle = await prisma.vehicle.findUnique({ where: { id: vehicleId }, select: { isSimulated: true } });
  if (!vehicle) throw new AppError(404, 'VEHICLE_NOT_FOUND', 'El vehículo no está disponible.');
  const rows = await prisma.maintenanceSchedule.findMany({
    where: { vehicleId, status: { in: ['ACTIVE', 'PAUSED'] } },
    select: { id: true, title: true, nextDueAt: true, nextDueMileageKm: true, status: true },
    orderBy: [{ nextDueAt: 'asc' }, { createdAt: 'desc' }],
    take: 201
  });
  return {
    isSimulated: vehicle.isSimulated,
    truncated: rows.length > 200,
    schedules: rows.slice(0, 200).map((row) => ({
      id: row.id, title: row.title, recordType: 'MAINTENANCE_SCHEDULE' as const,
      ...(row.nextDueAt ? { dueDate: row.nextDueAt.toISOString() } : {}),
      ...(row.nextDueMileageKm !== null ? { mileageKm: row.nextDueMileageKm } : {}),
      scheduleStatus: row.status
    }))
  };
};
