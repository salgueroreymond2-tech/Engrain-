import { apiClient } from '../lib/api-client';
import { Vehicle, CreateVehicleInput, UpdateVehicleInput } from '../types/vehicle';
import { MOCK_VEHICLES } from './mockAdapters';
import { isExplicitDemoMode } from '../lib/demo-mode';

// In-memory store for interactive demo mutations
// Load persisted demo vehicles from localStorage if available
let localVehicles: Vehicle[] = (() => {
  if (typeof window !== 'undefined') {
    const stored = localStorage.getItem('engrain_demo_vehicles');
    if (stored) {
      try {
        const savedVehicles = JSON.parse(stored) as Vehicle[];
        return savedVehicles.map((vehicle) => {
          const demoReference = MOCK_VEHICLES.find((mockVehicle) => mockVehicle.id === vehicle.id)?.catalogPhoto;
          return vehicle.catalogPhoto || !demoReference ? vehicle : { ...vehicle, catalogPhoto: demoReference };
        });
      } catch {
        // ignore parse errors and fall back to mock data
      }
    }
  }
  return [...MOCK_VEHICLES];
})();

export const vehicleService = {
  async getVehicles(): Promise<Vehicle[]> {
    if (isExplicitDemoMode()) {
      return localVehicles;
    }

    const response = await apiClient<{ vehicles: Vehicle[] }>('/vehicles');
    return response.vehicles;
  },

  async getVehicleById(id: string): Promise<Vehicle> {
    if (isExplicitDemoMode()) {
      const found = localVehicles.find((v) => v.id === id);
      if (found) return found;
      throw new Error('Vehículo no encontrado');
    }

    try {
      const response = await apiClient<{ vehicle: Vehicle }>(`/vehicles/${id}`);
      return response.vehicle;
    } catch (err: any) {
      throw err;
    }
  },

  async createVehicle(input: CreateVehicleInput): Promise<Vehicle> {
    if (isExplicitDemoMode()) {
      const newVeh: Vehicle = {
        id: `veh-${Math.floor(100 + Math.random() * 900)}`,
        ownerId: 'usr-owner-demo',
        vin: input.vin?.toUpperCase() || null,
        plate: input.plate?.toUpperCase() || null,
        make: input.make,
        model: input.model,
        year: input.year,
        mileageKm: input.mileageKm,
        exteriorColor: input.exteriorColor,
        catalogModelYearId: input.catalogModelYearId,
        catalogTrimId: input.catalogTrimId,
        status: 'ACTIVE',
        dataSource: input.dataSource || 'WORKSHOP',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      localVehicles = [newVeh, ...localVehicles];
      // Persist demo vehicles to localStorage
      localStorage.setItem('engrain_demo_vehicles', JSON.stringify(localVehicles));
      return newVeh;
    }

    try {
      const response = await apiClient<{ vehicle: Vehicle }>('/vehicles', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      const res = response.vehicle;
      localVehicles = [res, ...localVehicles];
      return res;
    } catch (err: any) {
      throw err;
    }
  },

  async updateVehicle(id: string, input: UpdateVehicleInput): Promise<Vehicle> {
    if (isExplicitDemoMode()) {
      const idx = localVehicles.findIndex((v) => v.id === id);
      if (idx !== -1) {
        localVehicles[idx] = {
          ...localVehicles[idx],
          ...input,
          updatedAt: new Date().toISOString(),
        };
        // Persist demo vehicles after update
        localStorage.setItem('engrain_demo_vehicles', JSON.stringify(localVehicles));
        return localVehicles[idx];
      }
      throw new Error('Vehículo no encontrado');
    }

    try {
      const response = await apiClient<{ vehicle: Vehicle }>(`/vehicles/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(input),
      });
      const res = response.vehicle;
      const idx = localVehicles.findIndex((v) => v.id === id);
      if (idx !== -1) localVehicles[idx] = res;
      return res;
    } catch (err: any) {
      throw err;
    }
  },

  async deleteVehicle(id: string): Promise<void> {
    if (isExplicitDemoMode()) {
      localVehicles = localVehicles.filter((v) => v.id !== id);
      return;
    }

    try {
      await apiClient<void>(`/vehicles/${id}`, {
        method: 'DELETE',
      });
      localVehicles = localVehicles.filter((v) => v.id !== id);
    } catch (err: any) {
      throw err;
    }
  },

  async getPhotoUrl(id: string): Promise<string> {
    const response = await apiClient<{ photo: { url: string } }>(`/vehicles/${id}/photo`);
    return response.photo.url;
  },

  async uploadPhoto(id: string, file: File): Promise<void> {
    if (isExplicitDemoMode()) {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('No se pudo leer la fotografía.'));
        reader.onerror = () => reject(new Error('No se pudo leer la fotografía.'));
        reader.readAsDataURL(file);
      });
      localVehicles = localVehicles.map((vehicle) => vehicle.id === id ? { ...vehicle, photoDataUrl: dataUrl, hasPhoto: true, photoMimeType: file.type, photoUploadedAt: new Date().toISOString() } : vehicle);
      localStorage.setItem('engrain_demo_vehicles', JSON.stringify(localVehicles));
      return;
    }

    await apiClient<{ photo: unknown }>(`/vehicles/${id}/photo`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream',
        'X-Vehicle-Photo-Filename': encodeURIComponent(file.name),
        'X-Vehicle-Photo-Mime-Type': file.type,
      },
      body: await file.arrayBuffer(),
    });
  },

  async deletePhoto(id: string): Promise<void> {
    if (isExplicitDemoMode()) {
      localVehicles = localVehicles.map((vehicle) => vehicle.id === id ? { ...vehicle, photoDataUrl: undefined, hasPhoto: false, photoMimeType: undefined, photoUploadedAt: undefined } : vehicle);
      localStorage.setItem('engrain_demo_vehicles', JSON.stringify(localVehicles));
      return;
    }
    await apiClient<void>(`/vehicles/${id}/photo`, { method: 'DELETE' });
  },
};
