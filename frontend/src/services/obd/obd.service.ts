import type { ObdConnectionState, ObdDevice, ObdReading, ObdTransport } from './obd.types';
import { parseDtcResponse, parsePid } from './elm327.parser';

export class ObdService {
  state: ObdConnectionState = 'idle';
  constructor(private readonly transport: ObdTransport, private readonly onState?: (state: ObdConnectionState) => void) {}
  private setState(state: ObdConnectionState) { this.state = state; this.onState?.(state); }
  async discover(): Promise<ObdDevice[]> { this.setState('scanning'); try { const devices = await this.transport.scan(); this.setState(devices.length ? 'found' : 'idle'); return devices; } catch (error) { this.setState('error'); throw error; } }
  async connect(device: ObdDevice) { this.setState('connecting'); try { await this.transport.connect(device.id); this.setState('connected'); await this.transport.write('ATZ\r'); await this.transport.read(); await this.transport.write('ATE0\r'); await this.transport.read(); this.setState('ecu-ready'); } catch (error) { this.setState('error'); throw error; } }
  async read(): Promise<ObdReading> { this.setState('reading'); try { await this.transport.write('03\r'); const dtcs = parseDtcResponse(await this.transport.read()); const measurements: ObdReading['measurements'] = []; for (const [command, pid] of [['010C\r', '0C'], ['010D\r', '0D'], ['0105\r', '05']] as const) { await this.transport.write(command); measurements.push(parsePid(pid, await this.transport.read())); } const reading = { capturedAt: new Date().toISOString(), dtcs, measurements }; this.setState('completed'); return reading; } catch (error) { this.setState('error'); throw error; } }
  async disconnect() { await this.transport.disconnect(); this.setState('disconnected'); }
}
