import type { ReadOnlyObdTransport } from './readOnlyObd';

/** Contract only: an audited native BLE plugin and a documented adapter profile are still required. */
export interface NativeBleReadOnlyAdapter extends ReadOnlyObdTransport {
  readonly adapterProfileId: string;
  readonly platform: 'android' | 'ios';
}
