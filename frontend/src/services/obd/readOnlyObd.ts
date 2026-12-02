/** Commands are limited to adapter formatting and standard OBD-II reads. */
export const READ_ONLY_COMMANDS = ['ATE0', 'ATL0', 'ATH0', '0100', '0104', '0105', '010C', '010D', '03'] as const;
export type ReadOnlyCommand = typeof READ_ONLY_COMMANDS[number];
export const assertReadOnlyCommand = (command: string): ReadOnlyCommand => {
  const normalized = command.trim().toUpperCase();
  if (!(READ_ONLY_COMMANDS as readonly string[]).includes(normalized)) throw new Error('Comando OBD2 no permitido.');
  return normalized as ReadOnlyCommand;
};

export interface ReadOnlyObdTransport {
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  exchange(command: ReadOnlyCommand): Promise<string>;
}

export type PhysicalReading = {
  metric: string; label: string; value: number | null; unit: string; capturedAt: string;
  status: 'AVAILABLE' | 'UNSUPPORTED' | 'NO_DATA' | 'INVALID';
  source: 'UNVERIFIED_DEVICE'; isSimulated: false; physicalConnectionVerified: false;
};

const responseBytes = (raw: string, request: string, prefix: string): number[] | null => {
  const lines = raw.toUpperCase().replace(/>/g, '').split(/[\r\n]+/).map((line) => line.trim()).filter(Boolean);
  const frames: number[][] = [];
  for (const line of lines) {
    const compact = line.replace(/\s+/g, '');
    if (compact === request || compact.startsWith('SEARCHING') || compact === 'NODATA') continue;
    if (!/^(?:[0-9A-F]{2})+$/.test(compact)) continue;
    if (compact.startsWith(prefix)) frames.push((compact.match(/../g) ?? []).map((part) => Number.parseInt(part, 16)));
  }
  if (frames.length > 1) throw new Error('Respuesta de varias unidades no compatible; se necesita revisión del adaptador.');
  return frames[0] ?? null;
};

const supportedPid = (mask: number[], pid: number): boolean => {
  const index = Math.floor((pid - 1) / 8);
  const bit = 7 - ((pid - 1) % 8);
  return (mask[index] & (1 << bit)) !== 0;
};

const measurements = [
  { pid: 0x04, command: '0104' as const, metric: 'engine_load', label: 'Carga calculada del motor', unit: '%', decode: (a: number) => a * 100 / 255 },
  { pid: 0x05, command: '0105' as const, metric: 'coolant_temperature', label: 'Temperatura del refrigerante', unit: '°C', decode: (a: number) => a - 40 },
  { pid: 0x0c, command: '010C' as const, metric: 'engine_rpm', label: 'RPM del motor', unit: 'rpm', decode: (a: number, b?: number) => b === undefined ? null : (a * 256 + b) / 4 },
  { pid: 0x0d, command: '010D' as const, metric: 'vehicle_speed', label: 'Velocidad', unit: 'km/h', decode: (a: number) => a }
];

export class ReadOnlyObdSession {
  constructor(private readonly transport: ReadOnlyObdTransport) {}

  async connect(): Promise<void> {
    await this.transport.connect();
    try {
      for (const command of ['ATE0', 'ATL0', 'ATH0'] as const) {
        const response = await this.transport.exchange(command);
        if (!response.toUpperCase().includes('OK')) throw new Error('El adaptador no aceptó la configuración de lectura.');
      }
    } catch (error) { await this.transport.disconnect(); throw error; }
  }

  async disconnect(): Promise<void> { await this.transport.disconnect(); }

  async read(): Promise<{ readings: PhysicalReading[]; dtcs: string[]; dtcStatus: 'AVAILABLE' | 'NO_DATA' | 'INVALID'; isSimulated: false; physicalConnectionVerified: false }> {
    const support = responseBytes(await this.transport.exchange('0100'), '0100', '4100');
    if (!support || support.length < 6) throw new Error('No se pudieron determinar los sensores compatibles.');
    const mask = support.slice(2, 6);
    const readings: PhysicalReading[] = [];
    for (const item of measurements) {
      const capturedAt = new Date().toISOString();
      let status: PhysicalReading['status'] = 'UNSUPPORTED';
      let value: number | null = null;
      if (supportedPid(mask, item.pid)) {
        const raw = await this.transport.exchange(item.command);
        const bytes = responseBytes(raw, item.command, `41${item.command.slice(2)}`);
        if (/NO\s*DATA/i.test(raw)) status = 'NO_DATA';
        else if (!bytes || bytes.length < 3) status = 'INVALID';
        else { value = item.decode(bytes[2], bytes[3]); status = value === null ? 'INVALID' : 'AVAILABLE'; }
      }
      readings.push({ metric: item.metric, label: item.label, value, unit: item.unit, capturedAt, status, source: 'UNVERIFIED_DEVICE', isSimulated: false, physicalConnectionVerified: false });
    }

    const rawCodes = await this.transport.exchange('03');
    const codeBytes = responseBytes(rawCodes, '03', '43');
    let dtcStatus: 'AVAILABLE' | 'NO_DATA' | 'INVALID' = /NO\s*DATA/i.test(rawCodes) ? 'NO_DATA' : 'INVALID';
    const dtcs: string[] = [];
    if (codeBytes && (codeBytes.length - 1) % 2 === 0) {
      dtcStatus = 'AVAILABLE';
      for (let index = 1; index < codeBytes.length; index += 2) {
        const a = codeBytes[index]; const b = codeBytes[index + 1];
        if (a === 0 && b === 0) continue;
        dtcs.push(`${['P', 'C', 'B', 'U'][a >> 6]}${(a >> 4) & 3}${(a & 15).toString(16).toUpperCase()}${b.toString(16).padStart(2, '0').toUpperCase()}`);
      }
    }
    return { readings, dtcs, dtcStatus, isSimulated: false, physicalConnectionVerified: false };
  }
}
