import { describe, expect, it } from 'vitest';
import { parseDtcResponse, parsePid, parseSupportedPids } from './elm327.parser';
describe('ELM327 parser', () => {
  it('parses DTC P0300', () => expect(parseDtcResponse('43 03 00 00 00 00')).toEqual(['P0300']));
  it('parses standard PID measurements', () => { expect(parsePid('0C', '41 0C 1A F8')).toEqual({ pid: '0C', value: 1726, unit: 'rpm' }); expect(parsePid('0D', '41 0D 28')).toEqual({ pid: '0D', value: 40, unit: 'km/h' }); });
  it('parses supported PID bitmaps', () => expect(parseSupportedPids('41 00 BE 3F A8 13')).toContain(1));
});
