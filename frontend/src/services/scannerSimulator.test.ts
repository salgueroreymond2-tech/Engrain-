import { describe, expect, it } from 'vitest';
import { SimulatedScanner } from './scannerSimulator';

describe('Simulador OBD2 local', () => {
  it('exige conexión simulada y etiqueta lecturas y códigos', () => {
    const scanner = new SimulatedScanner();
    expect(() => scanner.read('healthy')).toThrow();
    scanner.connect();
    const result = scanner.read('misfire');
    expect(result).toMatchObject({ isSimulated: true, status: 'COMPLETE', dtcs: ['P0300'] });
    expect(result.readings.every((reading) => reading.source === 'SIMULATED' && reading.status === 'SIMULATED')).toBe(true);
    scanner.disconnect();
    expect(scanner.isConnected).toBe(false);
  });

  it('representa respuestas vacías, sensores no soportados y pérdida de conexión', () => {
    const scanner = new SimulatedScanner();
    scanner.connect();
    expect(scanner.read('empty')).toMatchObject({ status: 'PARTIAL', readings: [], dtcs: [] });
    expect(scanner.read('unsupported').readings).toContainEqual(expect.objectContaining({ status: 'UNSUPPORTED', value: null }));
    expect(scanner.read('connection_loss')).toMatchObject({ status: 'INTERRUPTED', readings: [] });
    expect(scanner.isConnected).toBe(false);
  });
});
