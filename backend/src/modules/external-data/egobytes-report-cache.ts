import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { z } from "zod";
import { env } from "../../config/env";
import { AppError } from "../../shared/errors/app-error";
import { parseEgobytesReport, type EgobytesData } from "./egobytes-report";

const BUCKET = "engrain-private-vehicle-reports";
const MAX_BYTES = 900_000;
const metadata = z.object({ reportId: z.string().regex(/^[a-f0-9]{64}$/), checkedAt: z.string().datetime(), plate: z.string().min(1).max(20), plateClass: z.enum(["particular", "CL", "MOT"]), data: z.unknown() });
export type SavedEgobytesReport = Omit<z.infer<typeof metadata>, "data"> & { data: EgobytesData };

const config = () => {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY || !env.EGOBYTES_REPORT_ENCRYPTION_KEY) throw new AppError(503, "REPORT_STORAGE_NOT_CONFIGURED", "El almacenamiento de informes aún no está configurado.");
  const key = Buffer.from(env.EGOBYTES_REPORT_ENCRYPTION_KEY, "base64");
  if (key.length !== 32) throw new AppError(503, "REPORT_STORAGE_NOT_CONFIGURED", "El almacenamiento de informes aún no está configurado.");
  const token = env.SUPABASE_SERVICE_ROLE_KEY;
  return { root: `${env.SUPABASE_URL.replace(/\/$/, "")}/storage/v1`, headers: { apikey: token, ...(!token.startsWith("sb_secret_") ? { Authorization: `Bearer ${token}` } : {}) }, key };
};
const objectPath = (vehicleId: string) => `${BUCKET}/vehicles/${encodeURIComponent(vehicleId)}/latest.bin`;
const aad = (vehicleId: string) => Buffer.from(`engrain-egobytes-report:v1:${vehicleId}`, "utf8");

export function encryptReport(vehicleId: string, report: SavedEgobytesReport, key: Buffer): Buffer {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(aad(vehicleId));
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(report), "utf8"), cipher.final()]);
  const output = Buffer.from(JSON.stringify({ version: 1, iv: iv.toString("base64"), tag: cipher.getAuthTag().toString("base64"), ciphertext: encrypted.toString("base64") }), "utf8");
  if (output.length > MAX_BYTES) throw new AppError(502, "REPORT_TOO_LARGE", "El informe recibido es demasiado grande para guardarlo.");
  return output;
}

export function decryptReport(vehicleId: string, bytes: Buffer, key: Buffer): SavedEgobytesReport {
  try {
    if (bytes.length > MAX_BYTES) throw new Error("too large");
    const box = z.object({ version: z.literal(1), iv: z.string(), tag: z.string(), ciphertext: z.string() }).parse(JSON.parse(bytes.toString("utf8")));
    const iv = Buffer.from(box.iv, "base64"); const tag = Buffer.from(box.tag, "base64");
    if (iv.length !== 12 || tag.length !== 16) throw new Error("invalid encryption metadata");
    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAAD(aad(vehicleId)); decipher.setAuthTag(tag);
    const plaintext = Buffer.concat([decipher.update(Buffer.from(box.ciphertext, "base64")), decipher.final()]);
    const report = metadata.parse(JSON.parse(plaintext.toString("utf8")));
    return { ...report, data: parseEgobytesReport(report.data) };
  } catch { throw new AppError(502, "REPORT_STORAGE_INVALID", "No se pudo leer el informe guardado."); }
}

export async function readSavedReport(vehicleId: string): Promise<SavedEgobytesReport | null> {
  const cfg = config();
  let response: Response;
  try { response = await fetch(`${cfg.root}/object/authenticated/${objectPath(vehicleId)}`, { headers: cfg.headers, redirect: "error", signal: AbortSignal.timeout(15000), cache: "no-store" }); }
  catch { throw new AppError(502, "REPORT_STORAGE_UNAVAILABLE", "No se pudo consultar el informe guardado."); }
  if (!response.ok) {
    let body: { statusCode?: string | number; code?: string; error?: string } = {};
    try { body = await response.json() as typeof body; } catch { /* Do not expose vendor errors. */ }
    if (body.code === "NoSuchKey" || (!body.code && body.error === "not_found")) return null;
    throw new AppError(502, "REPORT_STORAGE_UNAVAILABLE", "No se pudo consultar el informe guardado.");
  }
  const size = Number(response.headers.get("content-length"));
  if (size > MAX_BYTES) throw new AppError(502, "REPORT_STORAGE_INVALID", "No se pudo leer el informe guardado.");
  return decryptReport(vehicleId, Buffer.from(await response.arrayBuffer()), cfg.key);
}

export async function saveReport(vehicleId: string, report: SavedEgobytesReport): Promise<void> {
  const cfg = config();
  const data = encryptReport(vehicleId, report, cfg.key);
  let response: Response;
  try {
    response = await fetch(`${cfg.root}/object/${objectPath(vehicleId)}`, { method: "POST", headers: { ...cfg.headers, "Content-Type": "application/octet-stream", "Cache-Control": "no-store", "x-upsert": "true" }, body: Uint8Array.from(data), redirect: "error", signal: AbortSignal.timeout(15000) });
  } catch { throw new AppError(502, "REPORT_STORAGE_UNAVAILABLE", "No se pudo guardar el informe; la consulta anterior se conserva."); }
  if (!response.ok) throw new AppError(502, "REPORT_STORAGE_UNAVAILABLE", "No se pudo guardar el informe; la consulta anterior se conserva.");
}
