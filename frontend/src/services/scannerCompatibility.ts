const initialBrands = new Set(['toyota', 'nissan', 'hyundai', 'kia', 'honda', 'suzuki']);

/** Brand presence is not proof of compatibility for a particular vehicle. */
export const scannerCompatibility = (make: string) => ({
  status: 'NOT_TESTED' as const,
  inInitialCatalog: initialBrands.has(make.trim().toLocaleLowerCase()),
  limitations: 'La compatibilidad depende del modelo, año, mercado, adaptador, protocolo y sensores efectivamente probados.'
});
