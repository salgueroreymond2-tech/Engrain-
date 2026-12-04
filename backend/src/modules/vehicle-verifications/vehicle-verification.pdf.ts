import { readFileSync } from "node:fs";
import { join } from "node:path";
import QRCode from "qrcode";

type PdfData = { id: string; seriesId: string; version: number; status: string; revocationReason?: string | null; publicLinkRevoked?: boolean; issuedAt: Date | string | null; validationUrl: string; snapshot: Record<string, any> };
const escape = (text: string): string => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\x20-\x7E]/g, "?").replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
const wrap = (value: string, max = 84): string[] => { const result: string[] = []; let line = ""; for (const word of value.split(/\s+/)) { if (line && (line + " " + word).length > max) { result.push(line); line = word; } else line = line ? line + " " + word : word; } if (line) result.push(line); return result.length ? result : [""]; };
const jpegSize = (data: Buffer): { width: number; height: number } => { let i = 2; while (i < data.length) { if (data[i] !== 0xff) { i += 1; continue; } const marker = data[i + 1]; const length = data.readUInt16BE(i + 2); if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) return { height: data.readUInt16BE(i + 5), width: data.readUInt16BE(i + 7) }; i += 2 + length; } throw new Error("ENGRAIN logo JPEG dimensions could not be read."); };

export const renderVehicleVerificationPdf = async (data: PdfData): Promise<Buffer> => {
  const snapshot = data.snapshot;
  const checklist = Array.isArray(snapshot.checklist) ? snapshot.checklist as Array<Record<string, unknown>> : [];
  const vehicle = snapshot.vehicle ?? {};
  const issued = data.issuedAt ? new Date(data.issuedAt).toISOString() : "No disponible";
  const lines = [
    "CONSTANCIA DE VERIFICACION DE INFORMACION Y EVIDENCIAS VEHICULARES",
    "ENGRAIN | Driving Trust",
    "",
    "Identificador: " + data.seriesId + " | Documento: " + data.id,
    "Version: " + data.version + " | Emitida: " + issued,
    "Estado actual: " + data.status + (data.revocationReason ? " | Motivo de revocacion: " + data.revocationReason : ""),
    "Enlace publico: " + (data.publicLinkRevoked ? "Revocado por el propietario" : "Disponible para validacion"),
    "Taller emisor: " + (snapshot.workshop?.name ?? "No disponible"),
    "Responsable de revision: " + (snapshot.document?.reviewer ?? "Personal autorizado"),
    "Fecha de inspeccion: " + (snapshot.inspection?.inspectedAt ?? "No declarada"),
    "Vehiculo: " + [vehicle.year, vehicle.make, vehicle.model].filter(Boolean).join(" "),
    "VIN: " + (vehicle.vin ?? "No disponible") + " | Placa: " + (vehicle.plate ?? "No disponible"),
    "Kilometraje registrado: " + (vehicle.mileageKm ?? "No disponible") + " km" + (vehicle.isSimulated ? " | DATOS DE DEMOSTRACION" : ""),
    "",
    "ELEMENTOS REVISADOS"
  ];
  for (const item of checklist) {
    const evidenceIds = Array.isArray(item.evidenceIds) ? item.evidenceIds.map(String) : [];
    lines.push(...wrap("- " + String(item.label ?? item.key) + " | Estado: " + String(item.status) + " | Metodo: " + String(item.method) + " | Evidencias referenciadas: " + evidenceIds.length + (item.note ? " | Nota: " + String(item.note) : "")));
    const metadata = Array.isArray(snapshot.evidenceIndex) ? snapshot.evidenceIndex as Array<Record<string, unknown>> : [];
    for (const evidenceId of evidenceIds) {
      const evidence = metadata.find((entry) => entry.id === evidenceId);
      if (evidence) lines.push(...wrap("  Evidencia " + evidenceId + " | " + String(evidence.type) + " | " + String(evidence.fileName) + " | SHA-256 " + String(evidence.sha256)));
    }
  }
  lines.push("", "REGISTROS CONSULTADOS", "Mantenimientos: " + (Array.isArray(snapshot.maintenance) ? snapshot.maintenance.length : 0), "Ordenes: " + (Array.isArray(snapshot.workOrders) ? snapshot.workOrders.length : 0), "Lecturas OBD2: " + (Array.isArray(snapshot.diagnostics) ? snapshot.diagnostics.length : 0));
  if (Array.isArray(snapshot.diagnostics)) for (const scan of snapshot.diagnostics as Array<Record<string, any>>) lines.push(...wrap("OBD2 " + (scan.scannedAt ?? "") + " | " + (scan.source ?? "") + (scan.isSimulated ? " | SIMULADA" : "") + " | DTC: " + (scan.troubleCodes ?? []).map((item: Record<string, unknown>) => item.code).join(", ")));
  lines.push("", "HALLAZGOS", ...(wrap(String(snapshot.inspection?.findings || "No se declararon hallazgos."))), "", "LIMITACIONES", ...(wrap(String(snapshot.inspection?.limitations || "La inspeccion se limita a los elementos y evidencias expresamente descritos."))), "", ...wrap(String(snapshot.scope)), "", "VALIDACION PUBLICA", data.validationUrl, "Escanee el codigo QR para revisar vigencia e integridad en linea.");

  const pages: string[][] = [];
  for (let i = 0; i < lines.length; i += 43) pages.push(lines.slice(i, i + 43));
  if (!pages.length) pages.push(lines);
  const qr = QRCode.create(data.validationUrl, { errorCorrectionLevel: "M" }).modules;
  const qrCommands = ["q", "1 1 1 rg", "35 36 115 115 re f", "0 0 0 rg"];
  const cell = 108 / qr.size;
  for (let row = 0; row < qr.size; row += 1) for (let col = 0; col < qr.size; col += 1) if (qr.get(row, col)) qrCommands.push((35 + col * cell).toFixed(2) + " " + (42 + (qr.size - 1 - row) * cell).toFixed(2) + " " + cell.toFixed(2) + " " + cell.toFixed(2) + " re f");
  qrCommands.push("Q");
  const logo = readFileSync(join(__dirname, "assets", "engrain-logo.jpg"));
  const dimensions = jpegSize(logo);
  const imageObjectId = 4 + pages.length * 2;
  const objects = new Map<number, Buffer>();
  const pageIds = pages.map((_page, i) => 4 + i * 2);
  objects.set(1, Buffer.from("<< /Type /Catalog /Pages 2 0 R >>"));
  objects.set(2, Buffer.from("<< /Type /Pages /Kids [" + pageIds.map((id) => id + " 0 R").join(" ") + "] /Count " + pages.length + " >>"));
  objects.set(3, Buffer.from("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"));
  pages.forEach((page, index) => {
    const pageId = 4 + index * 2;
    const contentId = pageId + 1;
    const content = ["q", "/Im1 185 46 360 60 cm Do", "Q", "BT /F1 8.5 Tf 48 790 Td 13 TL", ...page.map((line) => "(" + escape(line) + ") Tj T*"), "ET", ...(index === 0 && !data.publicLinkRevoked ? qrCommands : [])].join("\n");
    objects.set(pageId, Buffer.from("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> /XObject << /Im1 " + imageObjectId + " 0 R >> >> /Contents " + contentId + " 0 R >>"));
    objects.set(contentId, Buffer.from("<< /Length " + Buffer.byteLength(content, "ascii") + " >>\nstream\n" + content + "\nendstream"));
  });
  objects.set(imageObjectId, Buffer.concat([Buffer.from("<< /Type /XObject /Subtype /Image /Width " + dimensions.width + " /Height " + dimensions.height + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + logo.length + " >>\nstream\n"), logo, Buffer.from("\nendstream")]));
  const maxId = Math.max(...objects.keys());
  let pdf = Buffer.from("%PDF-1.4\n%ENGRAIN\n");
  const offsets = new Array<number>(maxId + 1).fill(0);
  for (let id = 1; id <= maxId; id += 1) { const object = objects.get(id); if (!object) continue; offsets[id] = pdf.length; pdf = Buffer.concat([pdf, Buffer.from(id + " 0 obj\n"), object, Buffer.from("\nendobj\n")]); }
  const xrefOffset = pdf.length;
  let xref = "xref\n0 " + (maxId + 1) + "\n0000000000 65535 f \n";
  for (let id = 1; id <= maxId; id += 1) xref += offsets[id] ? String(offsets[id]).padStart(10, "0") + " 00000 n \n" : "0000000000 00000 f \n";
  pdf = Buffer.concat([pdf, Buffer.from(xref + "trailer\n<< /Size " + (maxId + 1) + " /Root 1 0 R >>\nstartxref\n" + xrefOffset + "\n%%EOF")]);
  return pdf;
};
