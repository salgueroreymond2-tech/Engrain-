import { apiClient } from '../lib/api-client';

export interface VehicleStudyObservation {
  sourceName?: string;
  availability?: string;
  provenance?: string;
  isSimulated?: boolean;
}

export interface VehicleStudySection {
  key: string;
  status: string;
  isSimulated?: boolean;
  observations?: VehicleStudyObservation[];
}

export interface VehicleStudy {
  id: string;
  mode: 'MANUAL' | 'SIMULATED';
  status: string;
  isSimulated: boolean;
  sections: VehicleStudySection[];
}

export const vehicleStudyService = {
  async create(plate: string): Promise<VehicleStudy> {
    const response = await apiClient<{ study: VehicleStudy }>('/vehicle-studies', {
      method: 'POST',
      body: JSON.stringify({ plate: { number: plate }, mode: 'MANUAL' }),
    });
    return response.study;
  },

  async get(studyId: string): Promise<VehicleStudy> {
    const response = await apiClient<{ study: VehicleStudy }>(`/vehicle-studies/${studyId}`);
    return response.study;
  },
};
