import { describe, expect, it, vi } from 'vitest';
import { assertReadOnlyCommand, ReadOnlyObdSession, type ReadOnlyCommand, type ReadOnlyObdTransport } from './readOnlyObd';

describe('Lectura OBD2 de solo consulta', () => {
  it('decodifica sensores y DTC sin representar la conexión como verificada', async () => {
    const replies: Record<ReadOnlyCommand, string> = { ATE0: 'OK>', ATL0: 'OK>', ATH0: 'OK>', '0100': '41 00 FF FF FF FF>', '0104': '41 04 80>', '0105': '41 05 7B>', '010C': '41 0C 1A F8>', '010D': '41 0D 28>', '03': '43 03 00 01 33>' };
    const transport: ReadOnlyObdTransport = { connect: vi.fn(), disconnect: vi.fn(), exchange: vi.fn(async (command: ReadOnlyCommand) => replies[command]) };
    const session = new ReadOnlyObdSession(transport);
    await session.connect();
    const result = await session.read();
    expect(result).toMatchObject({ isSimulated: false, physicalConnectionVerified: false, dtcStatus: 'AVAILABLE', dtcs: ['P0300', 'P0133'] });
    expect(result.readings).toContainEqual(expect.objectContaining({ metric: 'engine_rpm', value: 1726, status: 'AVAILABLE' }));
    expect(result.readings).toContainEqual(expect.objectContaining({ metric: 'coolant_temperature', value: 83, status: 'AVAILABLE' }));
    expect(result.readings).toContainEqual(expect.objectContaining({ metric: 'vehicle_speed', value: 40, status: 'AVAILABLE' }));
    expect(result.readings.find((item) => item.metric === 'engine_load')?.value).toBeCloseTo(50.196, 3);
  });

  it('identifica sensores no soportados y no convierte NO DATA en vehículo sin fallas', async () => {
    const exchange = vi.fn(async (command: ReadOnlyCommand) => command === '0100' ? '41 00 00 00 00 00>' : command === '03' ? 'NO DATA>' : 'OK>');
    const session = new ReadOnlyObdSession({ connect: vi.fn(), disconnect: vi.fn(), exchange });
    await session.connect();
    const result = await session.read();
    expect(result.readings.every((item) => item.status === 'UNSUPPORTED' && item.value === null)).toBe(true);
    expect(result.dtcStatus).toBe('NO_DATA');
    expect(exchange).not.toHaveBeenCalledWith('010C');
  });

  it('rechaza comandos de escritura y respuestas ambiguas', async () => {
    for (const command of ['04', '2E1234', 'AT SH 123', '010C\r04']) expect(() => assertReadOnlyCommand(command)).toThrow();
    const exchange = vi.fn(async (command: ReadOnlyCommand) => command === '0100' ? '41 00 FF FF FF FF>' : command === '0104' ? '41 04 80\r41 04 81>' : 'OK>');
    const session = new ReadOnlyObdSession({ connect: vi.fn(), disconnect: vi.fn(), exchange });
    await session.connect();
    await expect(session.read()).rejects.toThrow('varias unidades');
  });
});
