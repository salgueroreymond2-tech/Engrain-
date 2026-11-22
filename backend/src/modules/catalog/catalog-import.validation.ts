import { catalogImportPayloadSchema, type CatalogImportPayload, type CatalogImportRow } from "./catalog-import.schemas";

export type CatalogImportIssue = {
  code: string;
  path: string;
  severity: "ERROR" | "WARNING";
  message: string;
};

export type CatalogImportValidation = {
  valid: boolean;
  issues: CatalogImportIssue[];
  payload?: CatalogImportPayload;
};

/** Normalize user-facing catalog names for search and duplicate checks, not display. */
export function normalizeCatalogName(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es-CR")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function duplicateKey(row: CatalogImportRow): string {
  return [
    normalizeCatalogName(row.brandName),
    normalizeCatalogName(row.modelName),
    normalizeCatalogName(row.registralStyle ?? ""),
    row.modelYear,
    normalizeCatalogName(row.trimName ?? ""),
    normalizeCatalogName(row.engineName ?? ""),
    row.displacementCc ?? "",
    row.fuelType ?? "",
    row.transmission ?? "",
    row.drivetrain ?? ""
  ].join("|");
}

function technicalVersionKey(row: CatalogImportRow): string | undefined {
  if (!row.fuelType && !row.displacementCc && !row.engineName && !row.transmission && !row.drivetrain) return undefined;
  return [
    normalizeCatalogName(row.brandName),
    normalizeCatalogName(row.modelName),
    row.modelYear,
    normalizeCatalogName(row.engineName ?? ""),
    row.displacementCc ?? "",
    row.fuelType ?? "",
    row.transmission ?? "",
    row.drivetrain ?? ""
  ].join("|");
}

export function validateCatalogImport(input: unknown): CatalogImportValidation {
  const parsed = catalogImportPayloadSchema.safeParse(input);
  if (!parsed.success) {
    return {
      valid: false,
      issues: parsed.error.issues.map(issue => ({
        code: "INVALID_FIELD",
        path: issue.path.join("."),
        severity: "ERROR",
        message: issue.message
      }))
    };
  }

  const payload = parsed.data;
  const issues: CatalogImportIssue[] = [];
  const sources = new Map(payload.sources.map(source => [source.id, source]));
  const seenRows = new Map<string, number>();
  const seenTechnicalVersions = new Map<string, { index: number; trimName: string }>();
  const sourceIds = new Set<string>();
  const brandNames = new Map<string, string>();
  const imageDefaults = new Map<string, number>();

  payload.sources.forEach((source, index) => {
    if (sourceIds.has(source.id)) {
      issues.push({ code: "DUPLICATE_SOURCE_ID", path: `sources.${index}.id`, severity: "ERROR", message: `El identificador de fuente '${source.id}' está repetido.` });
    }
    sourceIds.add(source.id);
    if (!source.licenseName && source.reusePermission === "AUTHORIZED") {
      issues.push({ code: "LICENSE_UNIDENTIFIED", path: `sources.${index}.licenseName`, severity: "ERROR", message: "Una fuente autorizada debe identificar la licencia aplicable." });
    }
  });

  payload.rows.forEach((row, index) => {
    const path = `rows.${index}`;
    const source = sources.get(row.sourceId);
    if (!source) {
      issues.push({ code: "SOURCE_NOT_IDENTIFIED", path: `${path}.sourceId`, severity: "ERROR", message: `No existe una fuente registrada con ID '${row.sourceId}'.` });
    } else if (source.reusePermission !== "AUTHORIZED") {
      issues.push({
        code: source.reusePermission === "REFERENCE_ONLY" ? "SOURCE_REFERENCE_ONLY" : "SOURCE_REUSE_UNCONFIRMED",
        path: `${path}.sourceId`,
        severity: "ERROR",
        message: source.reusePermission === "REFERENCE_ONLY"
          ? "Esta fuente sólo puede utilizarse como referencia; no se permite importar sus datos."
          : "No se confirmó permiso para reutilizar esta fuente."
      });
    }
    if (row.modelYear > new Date().getUTCFullYear() + 2) {
      issues.push({ code: "MODEL_YEAR_IN_FUTURE", path: `${path}.modelYear`, severity: "ERROR", message: "El año modelo supera el margen de dos años futuros permitido." });
    }
    if (row.yearKind !== "MODEL_YEAR") {
      issues.push({ code: "YEAR_NOT_CONFIRMED_AS_MODEL_YEAR", path: `${path}.yearKind`, severity: "WARNING", message: "El año se conserva con su semántica de origen y no se tratará como año modelo para la vinculación automática." });
    }
    if (row.fuelTypeRaw && !row.fuelType) {
      issues.push({ code: "FUEL_TYPE_UNMAPPED", path: `${path}.fuelTypeRaw`, severity: "WARNING", message: "El combustible original se conserva, pero no se asignará una categoría normalizada." });
    }
    if (row.transmissionRaw && !row.transmission) {
      issues.push({ code: "TRANSMISSION_UNMAPPED", path: `${path}.transmissionRaw`, severity: "WARNING", message: "La transmisión original se conserva, pero no se asignará una categoría normalizada." });
    }
    if (row.drivetrainRaw && !row.drivetrain) {
      issues.push({ code: "DRIVETRAIN_UNMAPPED", path: `${path}.drivetrainRaw`, severity: "WARNING", message: "La tracción original se conserva, pero no se asignará una categoría normalizada." });
    }
    if (row.image) {
      const imageSource = sources.get(row.image.sourceId);
      if (!imageSource) {
        issues.push({ code: "IMAGE_SOURCE_NOT_IDENTIFIED", path: `${path}.image.sourceId`, severity: "ERROR", message: `No existe una fuente registrada con ID '${row.image.sourceId}'.` });
      } else if (imageSource.reusePermission !== "AUTHORIZED") {
        issues.push({ code: "IMAGE_SOURCE_NOT_AUTHORIZED", path: `${path}.image.sourceId`, severity: "ERROR", message: "La fuente de la imagen no tiene permiso de reutilización confirmado." });
      }
    }

    const normalizedBrand = normalizeCatalogName(row.brandName);
    const existingBrand = brandNames.get(normalizedBrand);
    if (existingBrand && existingBrand !== row.brandName) {
      issues.push({ code: "BRAND_NORMALIZATION_COLLISION", path: `${path}.brandName`, severity: "WARNING", message: `La marca coincide tras normalizarse con '${existingBrand}'. Revisa si corresponde a un alias.` });
    } else {
      brandNames.set(normalizedBrand, row.brandName);
    }
    for (const alias of row.brandAliases) {
      const normalizedAlias = normalizeCatalogName(alias);
      const existingAliasBrand = brandNames.get(normalizedAlias);
      if (existingAliasBrand && normalizeCatalogName(existingAliasBrand) !== normalizedBrand) {
        issues.push({ code: "BRAND_ALIAS_COLLISION", path: `${path}.brandAliases`, severity: "ERROR", message: `El alias '${alias}' ya coincide con otra marca del lote.` });
      } else {
        brandNames.set(normalizedAlias, row.brandName);
      }
    }

    const key = duplicateKey(row);
    const duplicateIndex = seenRows.get(key);
    if (duplicateIndex !== undefined) {
      issues.push({ code: "DUPLICATE_VEHICLE_VERSION", path, severity: "ERROR", message: `La fila duplica la versión de rows.${duplicateIndex}.` });
    } else {
      seenRows.set(key, index);
    }

    const techKey = technicalVersionKey(row);
    if (techKey) {
      const previous = seenTechnicalVersions.get(techKey);
      if (previous && normalizeCatalogName(previous.trimName) !== normalizeCatalogName(row.trimName ?? "")) {
        issues.push({ code: "EQUIVALENT_VERSION_REVIEW", path, severity: "WARNING", message: `La configuración técnica coincide con rows.${previous.index}, pero el nombre de versión difiere; requiere revisión manual.` });
      } else if (!previous) {
        seenTechnicalVersions.set(techKey, { index, trimName: row.trimName ?? "" });
      }
    }

    if (row.image?.isDefault) {
      const modelKey = `${normalizedBrand}|${normalizeCatalogName(row.modelName)}`;
      const count = (imageDefaults.get(modelKey) ?? 0) + 1;
      imageDefaults.set(modelKey, count);
      if (count > 1) {
        issues.push({ code: "MULTIPLE_DEFAULT_IMAGES", path: `${path}.image.isDefault`, severity: "ERROR", message: "Un modelo sólo puede tener una imagen predeterminada en una importación." });
      }
    }
  });

  return { valid: !issues.some(issue => issue.severity === "ERROR"), issues, payload };
}

export class CatalogCsvError extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
    this.name = "CatalogCsvError";
  }
}

/** Parse RFC-4180-style CSV text with quoted delimiters and escaped quotes. */
export function parseCatalogCsv(content: string, maxRows = 5000): Array<Record<string, string>> {
  if (content.length > 5_000_000) throw new CatalogCsvError("CSV_TOO_LARGE", "El CSV supera el límite de 5 MB.");
  const records: string[][] = [];
  let record: string[] = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < content.length; index += 1) {
    const char = content[index];
    if (quoted) {
      if (char === '"' && content[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      if (field.length > 0) throw new CatalogCsvError("CSV_INVALID_QUOTE", "Las comillas deben abrir al inicio de una celda.");
      quoted = true;
    } else if (char === ",") {
      record.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      record.push(field);
      field = "";
      if (record.some(cell => cell.trim() !== "")) records.push(record);
      record = [];
      if (char === "\r" && content[index + 1] === "\n") index += 1;
      if (records.length > maxRows + 1) throw new CatalogCsvError("CSV_TOO_MANY_ROWS", `El CSV supera el límite de ${maxRows} filas.`);
    } else {
      field += char;
    }
  }

  if (quoted) throw new CatalogCsvError("CSV_UNTERMINATED_QUOTE", "El CSV contiene una celda con comillas sin cerrar.");
  record.push(field);
  if (record.some(cell => cell.trim() !== "")) records.push(record);
  if (records.length < 2) throw new CatalogCsvError("CSV_EMPTY", "El CSV debe incluir encabezados y al menos una fila.");
  if (records.length - 1 > maxRows) throw new CatalogCsvError("CSV_TOO_MANY_ROWS", `El CSV supera el límite de ${maxRows} filas.`);

  const headers = records[0].map(header => header.trim());
  if (headers.some(header => !header)) throw new CatalogCsvError("CSV_EMPTY_HEADER", "El CSV contiene un encabezado vacío.");
  const normalizedHeaders = headers.map(normalizeCatalogName);
  if (new Set(normalizedHeaders).size !== normalizedHeaders.length) throw new CatalogCsvError("CSV_DUPLICATE_HEADER", "El CSV contiene encabezados duplicados tras normalizarlos.");

  return records.slice(1).map((cells, rowIndex) => {
    if (cells.length !== headers.length) {
      throw new CatalogCsvError("CSV_COLUMN_COUNT_MISMATCH", `La fila ${rowIndex + 2} contiene ${cells.length} celdas; se esperaban ${headers.length}.`);
    }
    return Object.fromEntries(headers.map((header, index) => [header, cells[index].trim()]));
  });
}
