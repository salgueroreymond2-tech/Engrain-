type Category = 'PREVENTIVE' | 'BRAKES' | 'ELECTRICAL' | 'INSPECTION';
const rules: Array<{ category: Category; label: string; matches: RegExp }> = [
  { category: 'PREVENTIVE', label: 'Mantenimiento preventivo', matches: /\b(aceite|filtros?|afinacion|mantenimiento preventivo)\b/ },
  { category: 'BRAKES', label: 'Servicio de frenos', matches: /\b(frenos?|pastillas|balatas)\b/ },
  { category: 'ELECTRICAL', label: 'Servicio eléctrico', matches: /\b(bateria|alternador|sistema electrico)\b/ },
  { category: 'INSPECTION', label: 'Revisión o diagnóstico solicitado', matches: /\b(revision|inspeccion|diagnostico)\b/ }
];

/** Clasifica sólo el servicio pedido; nunca convierte síntomas en una falla. */
export const classifyRequestedService = (requestedService?: string) => {
  const normalized = (requestedService ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es');
  if (/\b(no|sin|excepto|descartar)\b/.test(normalized)) return { category: 'UNCLASSIFIED' as const, label: 'Sin clasificación sugerida', basis: 'La solicitud requiere interpretación humana por su formulación.' };
  const matches = rules.filter((rule) => rule.matches.test(normalized));
  if (!matches.length) return { category: 'UNCLASSIFIED' as const, label: 'Sin clasificación sugerida', basis: 'No se reconoció un servicio solicitado.' };
  if (matches.length > 1) return { category: 'MULTIPLE' as const, label: 'Varios servicios solicitados', basis: 'Se identificaron varias categorías en el servicio declarado.' };
  return { category: matches[0].category, label: matches[0].label, basis: 'Sugerencia basada únicamente en el servicio declarado.' };
};
