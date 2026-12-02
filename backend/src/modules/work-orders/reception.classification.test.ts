import { describe, expect, it } from 'vitest';
import { classifyRequestedService } from './reception.classification';

describe('Clasificación de recepción', () => {
  it('no deduce un servicio si el cliente no lo solicitó', () => {
    expect(classifyRequestedService().category).toBe('UNCLASSIFIED');
    expect(classifyRequestedService('Me gustaría que lo miren').category).toBe('UNCLASSIFIED');
    expect(classifyRequestedService('No quiero servicio de frenos').category).toBe('UNCLASSIFIED');
  });
  it('clasifica únicamente el servicio declarado y reconoce varias categorías', () => {
    expect(classifyRequestedService('Revisión de frenos').category).toBe('MULTIPLE');
    expect(classifyRequestedService('Cambio de aceite').category).toBe('PREVENTIVE');
    expect(classifyRequestedService('Batería').category).toBe('ELECTRICAL');
  });
});
