type PdfStudy = {
  studyId?: string;
  id?: string;
  status: string;
  isSimulated: boolean;
  createdAt: Date | string;
  vehicle: Record<string, unknown>;
  sections: Array<{ key: string; label?: string; status: string; source?: string; checkedAt?: Date | string; validUntil?: Date | string | null; isSimulated?: boolean; result?: unknown; warnings?: unknown }>;
  limitations?: string[];
};

const normalize = (value: string): string => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\x20-\x7E]/g, "?");
const escapePdf = (value: string): string => normalize(value).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");

const wrap = (value: string, max = 92): string[] => {
  const words = normalize(value).split(/\s+/).flatMap((word) => word.match(new RegExp(`.{1,${max}}`, "g")) ?? [""]);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    if (line && `${line} ${word}`.length > max) { lines.push(line); line = word; }
    else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
};

const printableValue = (value: unknown): string => {
  if (value === null || value === undefined) return "No hay datos disponibles.";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return value.length ? value.map(printableValue).join(" | ") : "Sin elementos informados";
  return Object.entries(value as Record<string, unknown>).map(([key, item]) => `${key.replace(/_/g, " ")}: ${printableValue(item)}`).join("; ") || "No hay datos disponibles.";
};

export const renderVehicleStudyPdf = (study: PdfStudy): Buffer => {
  const vehicle = study.vehicle;
  const title = study.isSimulated ? "INFORME DE DEMOSTRACION - DATOS SIMULADOS" : "ENGRAIN - ESTUDIO VEHICULAR";
  const lines = [
    title,
    `Estudio: ${study.studyId ?? study.id ?? ""}`,
    `Estado: ${study.status}`,
    `Generado: ${new Date(study.createdAt).toISOString()}`,
    `Vehiculo: ${vehicle.make ?? ""} ${vehicle.model ?? ""} ${vehicle.year ?? ""}`,
    `VIN: ${vehicle.vin ?? vehicle.vinMasked ?? "No compartido"}`,
    `Placa: ${vehicle.plate ?? vehicle.plateMasked ?? "No compartida"}`,
    "",
    ...(study.isSimulated ? ["ADVERTENCIA: Este archivo contiene datos ficticios para demostracion y no representa una consulta institucional real.", ""] : []),
    ...study.sections.flatMap((section) => [
      `${section.label ?? section.key} | ${section.status}${section.isSimulated ? " | SIMULATED" : ""}`,
      `Fuente: ${section.source ?? "No declarada"}`,
      `Consulta: ${section.checkedAt ? new Date(section.checkedAt).toISOString() : "No disponible"}${section.validUntil ? ` | Vigencia: ${new Date(section.validUntil).toISOString()}` : ""}`,
      `Resultado: ${printableValue(section.result)}`,
      ...(Array.isArray(section.warnings) ? section.warnings.map((warning) => `Advertencia: ${printableValue(warning)}`) : section.warnings ? [`Advertencia: ${printableValue(section.warnings)}`] : []),
      ""
    ]),
    "LIMITACIONES",
    ...(study.limitations ?? ["La falta de datos no significa que el vehiculo este libre de multas, gravamenes, accidentes o defectos.", "La integridad y los hashes no prueban que un procedimiento haya ocurrido.", "Este documento no es una certificacion mecanica, legal, registral ni tributaria."])
  ].flatMap((line) => wrap(line));

  const pageLineLimit = 49;
  const pages: string[][] = [];
  for (let index = 0; index < lines.length; index += pageLineLimit) pages.push(lines.slice(index, index + pageLineLimit));
  if (!pages.length) pages.push([title]);

  const objects: string[] = [];
  objects.push("<< /Type /Catalog /Pages 2 0 R >>");
  const pageRefs = pages.map((_page, index) => `${4 + index * 2} 0 R`).join(" ");
  objects.push(`<< /Type /Pages /Kids [${pageRefs}] /Count ${pages.length} >>`);
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  pages.forEach((page, index) => {
    const pageObject = 4 + index * 2;
    const contentObject = pageObject + 1;
    const stream = ["BT /F1 9 Tf 48 790 Td 13 TL", ...page.map((line) => `(${escapePdf(line)}) Tj T*`), "ET"].join("\n");
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentObject} 0 R >>`);
    objects.push(`<< /Length ${Buffer.byteLength(stream, "ascii")} >>\nstream\n${stream}\nendstream`);
  });

  let document = "%PDF-1.4\n%ENGRAIN\n";
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(document, "ascii"));
    document += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xrefOffset = Buffer.byteLength(document, "ascii");
  document += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) document += `${String(offset).padStart(10, "0")} 00000 n \n`;
  document += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return Buffer.from(document, "ascii");
};
