import { describe, expect, it } from 'vitest';
import { buildPassportUrl } from './publicPassportUrl';

describe('publicPassportUrl', () => {
  it('builds the canonical passport path and rejects unsafe tokens', () => {
    expect(buildPassportUrl('demo-token-123', 'https://engrain.example')).toBe(
      'https://engrain.example/passport/demo-token-123',
    );
    expect(() => buildPassportUrl('token/redirect', 'https://engrain.example')).toThrow();
  });
});
