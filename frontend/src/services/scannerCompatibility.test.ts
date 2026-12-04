import { describe, expect, it } from 'vitest';
import { scannerCompatibility } from './scannerCompatibility';

describe('Compatibilidad del escáner', () => {
  it('nunca presenta una marca del catálogo como probada sin evidencia', () => {
    for (const brand of ['Toyota', 'Nissan', 'Hyundai', 'Kia', 'Honda', 'Suzuki']) {
      expect(scannerCompatibility(brand)).toMatchObject({ status: 'NOT_TESTED', inInitialCatalog: true });
    }
    expect(scannerCompatibility('Otra marca')).toMatchObject({ status: 'NOT_TESTED', inInitialCatalog: false });
  });
});
