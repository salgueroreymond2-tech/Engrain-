import { describe, expect, it, vi } from 'vitest';
import { WebBluetoothTransport, type BluetoothApi } from './webBluetoothTransport';
import type { ReadOnlyCommand } from './readOnlyObd';

const profile = { serviceUuid: '00000001-0000-4000-8000-000000000001', writeCharacteristicUuid: '00000002-0000-4000-8000-000000000002', notifyCharacteristicUuid: '00000003-0000-4000-8000-000000000003', timeoutMs: 1000 };

class MockNotifier extends EventTarget {
  value?: DataView;
  async startNotifications() { return this; }
  receive(message: string) {
    const bytes = new TextEncoder().encode(message);
    this.value = new DataView(bytes.buffer);
    this.dispatchEvent(new Event('characteristicvaluechanged'));
  }
}

const setup = () => {
  const notifier = new MockNotifier();
  const writer = { writeValueWithResponse: vi.fn().mockResolvedValue(undefined) };
  const service = { getCharacteristic: vi.fn(async (uuid: string) => uuid === profile.notifyCharacteristicUuid ? notifier : writer) };
  const server = { getPrimaryService: vi.fn().mockResolvedValue(service) };
  const device = Object.assign(new EventTarget(), { gatt: { connect: vi.fn().mockResolvedValue(server), disconnect: vi.fn() } });
  const api = { requestDevice: vi.fn().mockResolvedValue(device) } as unknown as BluetoothApi;
  return { transport: new WebBluetoothTransport(profile, api), api, device, notifier, writer };
};

describe('Transporte BLE sin perfil de hardware incorporado', () => {
  it('exige UUID documentados, bloquea comandos prohibidos y une fragmentos', async () => {
    expect(() => new WebBluetoothTransport({ ...profile, serviceUuid: '' })).toThrow('UUID');
    const { transport, api, notifier, writer } = setup();
    await transport.connect();
    expect(api.requestDevice).toHaveBeenCalledWith({ filters: [{ services: [profile.serviceUuid] }] });
    await expect(transport.exchange('04' as ReadOnlyCommand)).rejects.toThrow('no permitido');
    expect(writer.writeValueWithResponse).not.toHaveBeenCalled();
    const response = transport.exchange('010C');
    notifier.receive('41 0C ');
    notifier.receive('1A F8>');
    await expect(response).resolves.toBe('41 0C 1A F8>');
    expect(writer.writeValueWithResponse).toHaveBeenCalledOnce();
    await transport.disconnect();
  });

  it('rechaza solicitudes paralelas y una lectura pendiente al desconectarse', async () => {
    const { transport } = setup();
    await transport.connect();
    const pending = transport.exchange('0105');
    const pendingAssertion = expect(pending).rejects.toThrow('desconectó');
    await expect(transport.exchange('010C')).rejects.toThrow('lectura en curso');
    await transport.disconnect();
    await pendingAssertion;
  });

  it('invalida la conexión tras un tiempo de espera para no confundir respuestas tardías', async () => {
    vi.useFakeTimers();
    try {
      const { transport, device, notifier } = setup();
      await transport.connect();
      const pending = transport.exchange('0105');
      const pendingAssertion = expect(pending).rejects.toThrow('no respondió a tiempo');
      await vi.advanceTimersByTimeAsync(1000);
      await pendingAssertion;
      notifier.receive('41 05 7B>');
      await expect(transport.exchange('010C')).rejects.toThrow('no está conectado');
      expect(device.gatt.disconnect).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });
});
