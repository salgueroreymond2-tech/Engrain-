import { describe, expect, it, vi } from "vitest";
import { decodeVinWithVpic } from "./vpic-vin";

const response = (result: Record<string, unknown>, status = 200) => new Response(JSON.stringify({ Results: [result] }), { status });

describe("NHTSA vPIC VIN decoder", () => {
  it("calls the official extended decoder and normalizes manufacturer fields", async () => {
    const fetcher = vi.fn().mockResolvedValue(response({
      Make: "BMW", Model: "X3", ModelYear: "2011", BodyClass: "Sport Utility Vehicle",
      Manufacturer: "BMW MANUFACTURER CORPORATION", EngineCylinders: "6", DisplacementL: "3.0",
      FuelTypePrimary: "Gasoline", PlantCountry: "UNITED STATES (USA)", ErrorCode: "0", ErrorText: "0 - VIN decoded cleanly."
    }));

    const result = await decodeVinWithVpic("5UXWX7C53BL123456", 2011, fetcher);

    expect(fetcher).toHaveBeenCalledOnce();
    const [url, options] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain("https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValuesExtended/");
    expect(new URL(url).searchParams.get("modelyear")).toBe("2011");
    expect(options.signal).toBeInstanceOf(AbortSignal);
    expect(result).toMatchObject({ status: "DECODED", make: "BMW", model: "X3", modelYear: "2011", engineCylinders: "6" });
  });

  it("returns a no-data result without inventing fields", async () => {
    const result = await decodeVinWithVpic("5UXWX7C53BL123456", 2011, vi.fn().mockResolvedValue(response({ ErrorCode: "1", ErrorText: "VIN not found" })));
    expect(result).toMatchObject({ status: "NO_DATA", make: null, model: null, modelYear: null, providerMessage: "VIN not found" });
  });

  it("marks partial decodes and truncates oversized provider strings", async () => {
    const result = await decodeVinWithVpic("5UXWX7C53BL123456", 2011, vi.fn().mockResolvedValue(response({ Make: "Toyota", ErrorCode: "0,10", ErrorText: "x".repeat(800) })));
    expect(result.status).toBe("PARTIAL");
    expect(result.providerMessage).toHaveLength(500);
  });

  it("maps timeouts, provider failures and malformed payloads to safe error codes", async () => {
    await expect(decodeVinWithVpic("5UXWX7C53BL123456", 2011, vi.fn().mockRejectedValue(new DOMException("timeout", "TimeoutError")))).rejects.toThrow("NHTSA_TIMEOUT");
    await expect(decodeVinWithVpic("5UXWX7C53BL123456", 2011, vi.fn().mockResolvedValue(new Response("", { status: 503 })))).rejects.toThrow("NHTSA_HTTP_503");
    await expect(decodeVinWithVpic("5UXWX7C53BL123456", 2011, vi.fn().mockResolvedValue(new Response("invalid", { status: 200 })))).rejects.toThrow("NHTSA_INVALID_RESPONSE");
  });
});
