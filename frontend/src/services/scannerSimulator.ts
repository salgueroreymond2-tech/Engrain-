/** Local-only simulator. No Bluetooth or vehicle communication occurs. */
export type ScannerScenario = 'healthy' | 'misfire' | 'catalyst' | 'cooling' | 'empty' | 'connection_loss' | 'unsupported';
export type ScannerReading = { metric: string; label: string; value: number | null; unit: string; status: 'SIMULATED' | 'UNSUPPORTED'; capturedAt: string; source: 'SIMULATED' };
export type ScannerSnapshot = { isSimulated: true; status: 'COMPLETE' | 'PARTIAL' | 'INTERRUPTED'; capturedAt: string; readings: ScannerReading[]; dtcs: string[] };

export class SimulatedScanner {
  private connected = false;
  connect(): void { this.connected = true; }
  disconnect(): void { this.connected = false; }
  get isConnected(): boolean { return this.connected; }

  read(scenario: ScannerScenario): ScannerSnapshot {
    if (!this.connected) throw new Error('El simulador está desconectado.');
    const capturedAt = new Date().toISOString();
    if (scenario === 'connection_loss') {
      this.disconnect();
      return { isSimulated: true, status: 'INTERRUPTED', capturedAt, readings: [], dtcs: [] };
    }
    if (scenario === 'empty') return { isSimulated: true, status: 'PARTIAL', capturedAt, readings: [], dtcs: [] };
    const reading = (metric: string, label: string, value: number | null, unit: string): ScannerReading => ({ metric, label, value, unit, capturedAt, source: 'SIMULATED', status: value === null ? 'UNSUPPORTED' : 'SIMULATED' });
    return {
      isSimulated: true,
      status: scenario === 'unsupported' ? 'PARTIAL' : 'COMPLETE',
      capturedAt,
      readings: [
        reading('engine_rpm', 'RPM del motor', scenario === 'misfire' ? 920 : 780, 'rpm'),
        reading('engine_load', 'Carga calculada del motor', 22.5, '%'),
        reading('vehicle_speed', 'Velocidad', 0, 'km/h'),
        reading('coolant_temperature', 'Temperatura del refrigerante', scenario === 'unsupported' ? null : scenario === 'cooling' ? 68 : 89, '°C')
      ],
      dtcs: scenario === 'misfire' ? ['P0300'] : scenario === 'catalyst' ? ['P0420'] : scenario === 'cooling' ? ['P0128'] : []
    };
  }
}
