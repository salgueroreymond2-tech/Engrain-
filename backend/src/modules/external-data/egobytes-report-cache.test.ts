import { afterEach, describe, expect, it, vi } from "vitest";
import { env } from "../../config/env";
import { decryptReport, encryptReport, readSavedReport, saveReport, type SavedEgobytesReport } from "./egobytes-report-cache";

const original = { url: env.SUPABASE_URL, key: env.SUPABASE_SERVICE_ROLE_KEY, encryption: env.EGOBYTES_REPORT_ENCRYPTION_KEY };
const key = Buffer.alloc(32, 7);
const report: SavedEgobytesReport = { reportId: "a".repeat(64), checkedAt: "2026-12-01T00:00:00.000Z", plate: "ABC123", plateClass: "particular", data: { datos: { vehiculo: { placa: "ABC123" }, propietarios: [{ nombre: "TEST OWNER" }] } } };
afterEach(() => { env.SUPABASE_URL = original.url; env.SUPABASE_SERVICE_ROLE_KEY = original.key; env.EGOBYTES_REPORT_ENCRYPTION_KEY = original.encryption; vi.unstubAllGlobals(); });
const configure = () => { env.SUPABASE_URL = "https://project-ref.supabase.co"; env.SUPABASE_SERVICE_ROLE_KEY = "sb_secret_test"; env.EGOBYTES_REPORT_ENCRYPTION_KEY = key.toString("base64"); };

describe("encrypted vehicle report storage", () => {
  it("encrypts data, prevents cross-vehicle reads and detects tampering", () => {
    const encrypted = encryptReport("car-a", report, key);
    expect(encrypted.toString()).not.toContain("TEST OWNER");
    expect(decryptReport("car-a", encrypted, key)).toEqual(report);
    expect(() => decryptReport("car-b", encrypted, key)).toThrow();
    const modified = JSON.parse(encrypted.toString()); modified.tag = Buffer.alloc(16, 1).toString("base64");
    expect(() => decryptReport("car-a", Buffer.from(JSON.stringify(modified)), key)).toThrow();
  });
  it("saves and reloads only ciphertext from private storage", async () => {
    configure();
    let stored = Buffer.alloc(0);
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async (_url, init) => {
      if (init?.method === "POST") { stored = Buffer.from(init.body as Uint8Array); return new Response(null, { status: 200 }); }
      return new Response(Uint8Array.from(stored), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);
    await saveReport("car-a", report);
    expect(stored.toString()).not.toContain("TEST OWNER");
    expect(new Headers(fetchMock.mock.calls[0]?.[1]?.headers).get("x-upsert")).toBe("true");
    expect(await readSavedReport("car-a")).toEqual(report);
  });
  it("distinguishes a missing object from an authorization or storage failure", async () => {
    configure();
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(JSON.stringify({ statusCode: "404", code: "NoSuchKey" }), { status: 400 })).mockResolvedValueOnce(new Response(JSON.stringify({ statusCode: "404", code: "NoSuchBucket" }), { status: 400 })).mockResolvedValueOnce(new Response(JSON.stringify({ statusCode: "403", code: "AccessDenied" }), { status: 400 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(readSavedReport("car-a")).resolves.toBeNull();
    await expect(readSavedReport("car-a")).rejects.toMatchObject({ code: "REPORT_STORAGE_UNAVAILABLE" });
    await expect(readSavedReport("car-a")).rejects.toMatchObject({ code: "REPORT_STORAGE_UNAVAILABLE" });
  });
});
