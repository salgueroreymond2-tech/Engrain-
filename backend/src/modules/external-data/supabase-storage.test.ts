import { afterEach, describe, expect, it, vi } from "vitest";

import { env } from "../../config/env";
import { AppError } from "../../shared/errors/app-error";
import { createPrivateEvidenceSignedUrl, uploadPrivateEvidence } from "./supabase-storage";

const original = {
  url: env.SUPABASE_URL,
  key: env.SUPABASE_SERVICE_ROLE_KEY,
  bucket: env.SUPABASE_STORAGE_BUCKET
};

afterEach(() => {
  env.SUPABASE_URL = original.url;
  env.SUPABASE_SERVICE_ROLE_KEY = original.key;
  env.SUPABASE_STORAGE_BUCKET = original.bucket;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("private Supabase evidence storage", () => {
  it("fails closed when storage credentials are not configured", async () => {
    env.SUPABASE_URL = undefined;
    env.SUPABASE_SERVICE_ROLE_KEY = undefined;
    await expect(uploadPrivateEvidence("external/file.pdf", Buffer.from("%PDF-1.7"), "application/pdf"))
      .rejects.toMatchObject<AppError>({ code: "EVIDENCE_STORAGE_NOT_CONFIGURED", statusCode: 503 });
  });

  it("uploads bytes to a private bucket with a server-only key and no upsert", async () => {
    env.SUPABASE_URL = "https://project-ref.supabase.co";
    env.SUPABASE_SERVICE_ROLE_KEY = "server-secret";
    env.SUPABASE_STORAGE_BUCKET = "private-evidence";
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await uploadPrivateEvidence("external-queries/query-1/file.pdf", Buffer.from("%PDF-1.7"), "application/pdf");

    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://project-ref.supabase.co/storage/v1/object/private-evidence/external-queries/query-1/file.pdf");
    expect(init?.method).toBe("POST");
    expect(new Headers(init?.headers).get("authorization")).toBe("Bearer server-secret");
    expect(new Headers(init?.headers).get("x-upsert")).toBe("false");
    expect(init?.body).toBeInstanceOf(ArrayBuffer);
  });

  it("creates a time-limited signed URL for a private object", async () => {
    env.SUPABASE_URL = "https://project-ref.supabase.co";
    env.SUPABASE_SERVICE_ROLE_KEY = "server-secret";
    env.SUPABASE_STORAGE_BUCKET = "private-evidence";
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({ signedURL: "/object/sign/private-evidence/file.pdf?token=signed" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await createPrivateEvidenceSignedUrl("file.pdf");

    expect(result.url).toBe("https://project-ref.supabase.co/storage/v1/object/sign/private-evidence/file.pdf?token=signed");
    expect(result.expiresAt.getTime()).toBeGreaterThan(Date.now());
    expect(fetchMock.mock.calls[0]?.[0]).toBe("https://project-ref.supabase.co/storage/v1/object/sign/private-evidence/file.pdf");
  });

  it("sends a modern secret key as apikey, not as a JWT bearer token", async () => {
    env.SUPABASE_URL = "https://project-ref.supabase.co";
    env.SUPABASE_SERVICE_ROLE_KEY = "sb_secret_example";
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await uploadPrivateEvidence("vehicle-photos/test/photo.png", Buffer.from("test"), "image/png");
    const headers = new Headers(fetchMock.mock.calls[0]?.[1]?.headers);
    expect(headers.get("apikey")).toBe("sb_secret_example");
    expect(headers.get("authorization")).toBeNull();
  });
});
