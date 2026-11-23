import { apiClient } from '../lib/api-client';

export interface VehicleTriageEvaluation {
  id: string;
  execution: {
    mode: string;
    provider: string | null;
    status: string;
    isSimulated: boolean;
  };
  evaluation: {
    tipoMantenimiento: string;
    nivelUrgencia: string | null;
  };
  policies: {
    requiereRevisionAsesor: boolean;
    alertaSeguridadVial: boolean;
    recommendedAction: string | null;
    warnings: string[];
  };
  audit: { evaluationId: string; timestamp: string };
}

export const vehicleTriageService = {
  async simulate(input: { description: string; vehicleType: string }): Promise<VehicleTriageEvaluation> {
    const response = await apiClient<{ evaluation: VehicleTriageEvaluation }>('/triage-vehicular', {
      method: 'POST',
      body: JSON.stringify({
        descripcionProblema: input.description,
        tipoVehiculo: input.vehicleType,
        codigosOBD: [],
        sintomas: [],
        origenReporte: 'SIMULADOR',
      }),
    });
    return response.evaluation;
  },
};
