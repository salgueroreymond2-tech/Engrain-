import { describe, expect, it } from "vitest";
import { renderVehicleVerificationPdf } from "./vehicle-verification.pdf";

describe("vehicle verification PDF", () => {
  it("renders the official logo, validation QR and evidence-scoped disclaimer", async () => {
    const pdf = await renderVehicleVerificationPdf({
      id: "certificate-id",
      seriesId: "VVC-ABC123",
      version: 1,
      status: "ISSUED",
      publicLinkRevoked: false,
      issuedAt: "2026-12-03T12:00:00.000Z",
      validationUrl: "https://engraincr.com/verify-certificate/0123456789012345678901234567890123456789012",
      snapshot: {
        document: { reviewer: "Taller autorizado" },
        workshop: { name: "Taller de prueba" },
        vehicle: { make: "Toyota", model: "Corolla", year: 2020, vin: "1HGCM82633A004352", plate: "ABC123", mileageKm: 83000, isSimulated: false },
        checklist: [{ label: "Identificación", status: "REVIEWED", method: "VISUAL", evidenceIds: ["evidence-1"] }],
        maintenance: [{ id: "maint-1" }], workOrders: [], diagnostics: [],
        scope: "No constituye certificación oficial, peritaje ni garantía mecánica."
      }
    });

    expect(pdf.subarray(0, 8).toString("ascii")).toBe("%PDF-1.4");
    expect(pdf.includes(Buffer.from("Taller de prueba"))).toBe(true);
    expect(pdf.includes(Buffer.from("verify-certificate"))).toBe(true);
    expect(pdf.includes(Buffer.from("DCTDecode"))).toBe(true);
    expect(pdf.includes(Buffer.from("No constituye certificacion oficial"))).toBe(true);
  });
});
