export type ObdConnectionState = 'idle' | 'scanning' | 'found' | 'connecting' | 'connected' | 'ecu-ready' | 'reading' | 'completed' | 'error' | 'disconnected';
export type ObdTransport = { scan(): Promise<ObdDevice[]>; connect(deviceId: string): Promise<void>; disconnect(): Promise<void>; write(command: string): Promise<void>; read(timeoutMs?: number): Promise<string>; onDisconnect?(listener: () => void): () => void };
export type ObdDevice = { id: string; name: string; transport: 'ble'; verifiedProfileId?: string };
export type ObdReading = { capturedAt: string; dtcs: string[]; measurements: Array<{ pid: string; value: number; unit: string }> };
