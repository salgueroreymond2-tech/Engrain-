import { assertReadOnlyCommand, type ReadOnlyCommand, type ReadOnlyObdTransport } from './readOnlyObd';

/** UUIDs must come from the documentation of the selected adapter, never from guesses. */
export type BleAdapterProfile = { serviceUuid: string; writeCharacteristicUuid: string; notifyCharacteristicUuid: string; timeoutMs?: number };
type NotifyCharacteristic = EventTarget & { value?: DataView; startNotifications(): Promise<unknown> };
type WriteCharacteristic = { writeValueWithResponse(value: Uint8Array): Promise<void> };
type GattService = { getCharacteristic(uuid: string): Promise<NotifyCharacteristic & WriteCharacteristic> };
type GattServer = { connect(): Promise<{ getPrimaryService(uuid: string): Promise<GattService> }>; disconnect(): void };
type BleDevice = EventTarget & { gatt?: GattServer };
export type BluetoothApi = { requestDevice(options: { filters: Array<{ services: string[] }> }): Promise<BleDevice> };
type Pending = { resolve(value: string): void; reject(error: Error): void; timer: ReturnType<typeof setTimeout>; buffer: string };

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Experimental transport. No adapter profile is shipped or claimed to be verified. */
export class WebBluetoothTransport implements ReadOnlyObdTransport {
  private device?: BleDevice;
  private notifier?: NotifyCharacteristic;
  private writer?: WriteCharacteristic;
  private pending?: Pending;
  private readonly timeoutMs: number;

  constructor(private readonly profile: BleAdapterProfile, private readonly bluetooth?: BluetoothApi) {
    if (![profile.serviceUuid, profile.writeCharacteristicUuid, profile.notifyCharacteristicUuid].every((value) => uuidPattern.test(value))) {
      throw new Error('Se requiere un perfil BLE documentado con UUID completos.');
    }
    this.timeoutMs = profile.timeoutMs ?? 8_000;
    if (!Number.isInteger(this.timeoutMs) || this.timeoutMs < 1_000 || this.timeoutMs > 30_000) throw new Error('Tiempo de espera BLE inválido.');
  }

  private finish(error?: Error, value = ''): void {
    const pending = this.pending;
    if (!pending) return;
    clearTimeout(pending.timer);
    this.pending = undefined;
    if (error) pending.reject(error); else pending.resolve(value);
  }

  private readonly onNotification = (event: Event) => {
    const view = (event.target as NotifyCharacteristic | null)?.value;
    if (!view || !this.pending) return;
    this.pending.buffer += new TextDecoder().decode(new Uint8Array(view.buffer, view.byteOffset, view.byteLength));
    if (this.pending.buffer.length > 4_096) { this.failConnection(new Error('La respuesta del adaptador excede el límite permitido.')); return; }
    if (this.pending.buffer.includes('>')) this.finish(undefined, this.pending.buffer);
  };

  private readonly onDisconnect = () => {
    this.finish(new Error('Se perdió la conexión con el adaptador.'));
    this.notifier?.removeEventListener('characteristicvaluechanged', this.onNotification);
    this.device?.removeEventListener('gattserverdisconnected', this.onDisconnect);
    this.device = undefined; this.writer = undefined; this.notifier = undefined;
  };

  private failConnection(error: Error): void {
    this.finish(error);
    const device = this.device;
    this.notifier?.removeEventListener('characteristicvaluechanged', this.onNotification);
    device?.removeEventListener('gattserverdisconnected', this.onDisconnect);
    this.device = undefined; this.writer = undefined; this.notifier = undefined;
    try { device?.gatt?.disconnect(); } catch { /* The transport is already invalidated. */ }
  }

  async connect(): Promise<void> {
    if (this.device && this.writer && this.notifier) throw new Error('El adaptador ya está conectado.');
    const api = this.bluetooth ?? (typeof navigator === 'undefined' ? undefined : (navigator as Navigator & { bluetooth?: BluetoothApi }).bluetooth);
    if (!api) throw new Error('Web Bluetooth no está disponible en este navegador.');
    const device = await api.requestDevice({ filters: [{ services: [this.profile.serviceUuid] }] });
    if (!device.gatt) throw new Error('El dispositivo no ofrece conexión GATT.');
    this.device = device;
    device.addEventListener('gattserverdisconnected', this.onDisconnect);
    try {
      const server = await device.gatt.connect();
      const service = await server.getPrimaryService(this.profile.serviceUuid);
      const notifier = await service.getCharacteristic(this.profile.notifyCharacteristicUuid);
      const writer = await service.getCharacteristic(this.profile.writeCharacteristicUuid);
      if (typeof notifier.startNotifications !== 'function' || typeof writer.writeValueWithResponse !== 'function') throw new Error('El perfil BLE no ofrece las características requeridas.');
      notifier.addEventListener('characteristicvaluechanged', this.onNotification);
      this.notifier = notifier;
      await notifier.startNotifications();
      this.writer = writer;
    } catch (error) { await this.disconnect(); throw error; }
  }

  async exchange(command: ReadOnlyCommand): Promise<string> {
    const allowed = assertReadOnlyCommand(command);
    if (!this.writer || !this.notifier) throw new Error('El adaptador no está conectado.');
    if (this.pending) throw new Error('Ya hay una lectura en curso.');
    const response = new Promise<string>((resolve, reject) => {
      const timer = setTimeout(() => this.failConnection(new Error('El adaptador no respondió a tiempo.')), this.timeoutMs);
      this.pending = { resolve, reject, timer, buffer: '' };
    });
    void this.writer.writeValueWithResponse(new TextEncoder().encode(`${allowed}\r`)).catch(() => this.failConnection(new Error('No se pudo enviar la solicitud de lectura.')));
    return response;
  }

  async disconnect(): Promise<void> {
    this.finish(new Error('El adaptador se desconectó.'));
    this.notifier?.removeEventListener('characteristicvaluechanged', this.onNotification);
    this.device?.removeEventListener('gattserverdisconnected', this.onDisconnect);
    try { this.device?.gatt?.disconnect(); } finally { this.device = undefined; this.writer = undefined; this.notifier = undefined; }
  }
}
