import { describe, expect, it } from "vitest";
import { CatalogCsvError, normalizeCatalogName, parseCatalogCsv, validateCatalogImport } from "./catalog-import.validation";

const allowedSource = {
  id: "mopt-demo",
  type: "MANUFACTURER" as const,
  name: "Test catalog source",
  publisher: "Ministerio de Obras Públicas y Transportes de Costa Rica",
  title: "Registro de vehículos por marca, estilo y características",
  url: "https://example.test/catalog",
  accessedAt: "2026-11-21T00:00:00.000Z",
  version: "2026-11-21 review",
  reusePermission: "AUTHORIZED" as const,
  licenseName: "CC BY 4.0 test fixture",
  licenseUrl: "https://creativecommons.org/licenses/by/4.0/"
};

const validRow = {
  brandName: "Toyota",
  modelName: "Corolla",
  registralStyle: "COROLLA",
  modelYear: 2023,
  trimName: "Full",
  displacementCc: 1800,
  fuelType: "GASOLINE" as const,
  transmission: "AUTOMATIC" as const,
  drivetrain: "FWD" as const,
  sourceId: "mopt-demo"
};

const payload = (rows = [validRow], source = allowedSource) => ({
  format: "JSON" as const,
  importVersion: "demo-1",
  sources: [source],
  rows
});

describe("catalog import validation", () => {
  it("normalizes accents, case and punctuation for search keys", () => {
    expect(normalizeCatalogName("  BYD  Song-Plus ")).toBe("byd song plus");
    expect(normalizeCatalogName("Citroën & Peugeot")).toBe("citroen and peugeot");
  });

  it("requires source identity and confirmed reuse rights", () => {
    const missing = validateCatalogImport(payload([{ ...validRow, sourceId: "unknown" }]));
    expect(missing.issues.some(issue => issue.code === "SOURCE_NOT_IDENTIFIED")).toBe(true);

    const noRights = validateCatalogImport(payload([validRow], { ...allowedSource, reusePermission: "UNKNOWN", licenseName: undefined, licenseUrl: undefined }));
    expect(noRights.valid).toBe(false);
    expect(noRights.issues.some(issue => issue.code === "SOURCE_REUSE_UNCONFIRMED")).toBe(true);
  });

  it("detects duplicate versions and equivalent specs for human review", () => {
    const duplicate = validateCatalogImport(payload([validRow, { ...validRow }]));
    expect(duplicate.issues.some(issue => issue.code === "DUPLICATE_VEHICLE_VERSION")).toBe(true);

    const equivalent = validateCatalogImport(payload([validRow, { ...validRow, trimName: "Luxury" }]));
    expect(equivalent.valid).toBe(true);
    expect(equivalent.issues.some(issue => issue.code === "EQUIVALENT_VERSION_REVIEW" && issue.severity === "WARNING")).toBe(true);
  });

  it("rejects model years outside the declared generation", () => {
    const invalid = validateCatalogImport(payload([{ ...validRow, generationStartYear: 2020, generationEndYear: 2022 }]));
    expect(invalid.valid).toBe(false);
    expect(invalid.issues.some(issue => issue.path === "rows.0.modelYear")).toBe(true);
  });

  it("keeps registral years distinct from confirmed model years", () => {
    const result = validateCatalogImport(payload([{ ...validRow, yearKind: "REGISTRAL_YEAR" }]));
    expect(result.valid).toBe(true);
    expect(result.issues.some(issue => issue.code === "YEAR_NOT_CONFIRMED_AS_MODEL_YEAR" && issue.severity === "WARNING")).toBe(true);
  });

  it("rejects an image without verifiable licensing metadata", () => {
    const invalid = validateCatalogImport(payload([{ ...validRow, image: {
      url: "https://example.test/car.jpg",
      license: "CC_BY",
      author: "Unknown",
      sourceUrl: "https://example.test",
      sourceId: "mopt-demo",
      isDefault: true
    } }]));
    expect(invalid.valid).toBe(false);
    expect(invalid.issues.some(issue => issue.path.includes("licenseUrl"))).toBe(true);
  });
});

describe("catalog CSV parser", () => {
  it("handles quoted commas, escaped quotes, CRLF and blank lines", () => {
    const rows = parseCatalogCsv('brand,model,style\r\nToyota,Corolla,"Sedan, 4 puertas"\r\n\r\nBYD,Song,"Style ""Plus"""');
    expect(rows).toEqual([
      { brand: "Toyota", model: "Corolla", style: "Sedan, 4 puertas" },
      { brand: "BYD", model: "Song", style: 'Style "Plus"' }
    ]);
  });

  it("rejects inconsistent rows and duplicate headers", () => {
    expect(() => parseCatalogCsv("brand,model\nToyota")).toThrowError(CatalogCsvError);
    expect(() => parseCatalogCsv("brand,BRAND\nToyota,Corolla")).toThrowError(CatalogCsvError);
  });
});
