export type VehicleStatus = 'ACTIVE' | 'ARCHIVED' | 'TRANSFER_PENDING';
export type DataSource = 'MANUAL' | 'OBD2' | 'WORKSHOP' | 'DEALERSHIP' | 'IMPORTED';

export interface VehicleCatalogPhoto {
  url: string;
  sourceUrl: string;
  author: string;
  license: string;
  licenseUrl: string;
}

export interface Vehicle {
  id: string;
  ownerId?: string;
  vin: string | null;
  plate?: string | null;
  make: string;
  model: string;
  year: number;
  mileageKm: number;
  exteriorColor?: string | null;
  hasPhoto?: boolean;
  photoUploadedAt?: string | null;
  photoDataUrl?: string;
  catalogPhoto?: VehicleCatalogPhoto;
  catalogModelYearId?: string | null;
  catalogTrimId?: string | null;
  status: VehicleStatus;
  dataSource: DataSource;
  isSimulated?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateVehicleInput {
  vin?: string;
  plate?: string;
  make: string;
  model: string;
  year: number;
  mileageKm: number;
  exteriorColor?: string;
  catalogModelYearId?: string;
  catalogTrimId?: string;
  dataSource?: DataSource;
}

export interface UpdateVehicleInput {
  vin?: string;
  plate?: string;
  make?: string;
  model?: string;
  year?: number;
  mileageKm?: number;
  dataSource?: DataSource;
  exteriorColor?: string;
}
