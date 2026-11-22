import { z } from 'zod';

// Schema for route param :id (uuid string)
export const maintenanceIdSchema = z.object({
  id: z.string().uuid(),
});

// Schema for query parameters on list endpoint
export const listMaintenancesQuerySchema = z.object({
  vehicleId: z.string().uuid().optional(),
  status: z.string().optional(), // could be refined with enum if needed
});

// Schema for creating a maintenance record
export const createMaintenanceSchema = z.object({
  vehicleId: z.string().uuid(),
  title: z.string().min(1),
  description: z.string().optional(),
  dueDate: z.string().optional(), // ISO date string; will be parsed in controller
  mileageKm: z.number().int().nonnegative().optional(),
  status: z.string().optional(),
});

// Schema for updating a maintenance record; all fields optional
export const updateMaintenanceSchema = createMaintenanceSchema.partial();
