import { env } from "../../config/env";
import { AppError } from "../../shared/errors/app-error";

const storageConfig = () => {
  const supabaseUrl = env.SUPABASE_URL;
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    throw new AppError(503, "EVIDENCE_STORAGE_NOT_CONFIGURED", "El almacenamiento privado de fotografías aún no está configurado.");
  }
  return { baseUrl: `${supabaseUrl.replace(/\/$/, "")}/storage/v1`, serviceRoleKey, bucket: env.SUPABASE_STORAGE_BUCKET };
};

const objectUrl = (baseUrl: string, bucket: string, key: string) =>
  `${baseUrl}/object/${encodeURIComponent(bucket)}/${key.split("/").map(encodeURIComponent).join("/")}`;

const storageHeaders = (key: string, contentType?: string) => ({
  apikey: key,
  ...(!key.startsWith("sb_secret_") ? { Authorization: `Bearer ${key}` } : {}),
  ...(contentType ? { "Content-Type": contentType } : {})
});

const storageFetch = async (url: string, init: RequestInit): Promise<Response> => {
  try {
    return await fetch(url, init);
  } catch {
    throw new AppError(502, "EVIDENCE_STORAGE_UNAVAILABLE", "The evidence storage service could not be reached.");
  }
};

const failStorageRequest = async (response: Response, code: string, message: string): Promise<never> => {
  // Avoid returning vendor payloads, URLs, or secret-bearing diagnostics to callers.
  await response.body?.cancel().catch(() => undefined);
  throw new AppError(502, code, message);
};

export const uploadPrivateEvidence = async (key: string, bytes: Uint8Array, contentType: string): Promise<void> => {
  const config = storageConfig();
  const body = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(body).set(bytes);
  const response = await storageFetch(objectUrl(config.baseUrl, config.bucket, key), {
    method: "POST",
    headers: { ...storageHeaders(config.serviceRoleKey, contentType), "x-upsert": "false" },
    body,
    signal: AbortSignal.timeout(15_000)
  });
  if (!response.ok) await failStorageRequest(response, "EVIDENCE_STORAGE_UPLOAD_FAILED", "The evidence file could not be stored.");
  await response.body?.cancel().catch(() => undefined);
};

export const deletePrivateEvidence = async (key: string): Promise<void> => {
  const config = storageConfig();
  const response = await storageFetch(`${config.baseUrl}/object/${encodeURIComponent(config.bucket)}`, {
    method: "DELETE",
    headers: { ...storageHeaders(config.serviceRoleKey), "Content-Type": "application/json" },
    body: JSON.stringify({ prefixes: [key] }),
    signal: AbortSignal.timeout(10_000)
  });
  if (!response.ok) await failStorageRequest(response, "EVIDENCE_STORAGE_DELETE_FAILED", "The uploaded evidence could not be removed after a failed database write.");
  await response.body?.cancel().catch(() => undefined);
};

export const createPrivateEvidenceSignedUrl = async (key: string): Promise<{ url: string; expiresAt: Date }> => {
  const config = storageConfig();
  const expiresIn = env.SUPABASE_STORAGE_SIGNED_URL_TTL_SECONDS;
  const response = await storageFetch(objectUrl(config.baseUrl, config.bucket, key).replace("/object/", "/object/sign/"), {
    method: "POST",
    headers: { ...storageHeaders(config.serviceRoleKey), "Content-Type": "application/json" },
    body: JSON.stringify({ expiresIn }),
    signal: AbortSignal.timeout(10_000)
  });
  if (!response.ok) await failStorageRequest(response, "EVIDENCE_STORAGE_LINK_FAILED", "A temporary evidence link could not be created.");

  let payload: { signedURL?: unknown };
  try {
    payload = await response.json() as { signedURL?: unknown };
  } catch {
    throw new AppError(502, "EVIDENCE_STORAGE_INVALID_RESPONSE", "The storage service returned an invalid signed link.");
  }
  if (typeof payload.signedURL !== "string" || payload.signedURL.length === 0) {
    throw new AppError(502, "EVIDENCE_STORAGE_INVALID_RESPONSE", "The storage service returned an invalid signed link.");
  }
  const url = payload.signedURL.startsWith("http")
    ? payload.signedURL
    : `${config.baseUrl}${payload.signedURL.startsWith("/") ? "" : "/"}${payload.signedURL}`;
  return { url, expiresAt: new Date(Date.now() + expiresIn * 1_000) };
};
