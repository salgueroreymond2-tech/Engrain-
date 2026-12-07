import { z } from "zod";

const vpicResponseSchema = z.object({
  Results: z.array(z.record(z.string(), z.unknown())).min(1)
});

const boundedText = (value: unknown, max = 200): string | null => {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const result = String(value).trim();
  return result && result.length <= max ? result : result ? result.slice(0, max) : null;
};

export type VpicVinDecode = {
  status: "DECODED" | "PARTIAL" | "NO_DATA";
  make: string | null;
  model: string | null;
  modelYear: string | null;
  bodyClass: string | null;
  manufacturer: string | null;
  engineCylinders: string | null;
  displacementL: string | null;
  fuelTypePrimary: string | null;
  plantCountry: string | null;
  providerErrorCode: string | null;
  providerMessage: string | null;
};

export async function decodeVinWithVpic(
  vin: string,
  modelYear: number,
  fetcher: typeof fetch = fetch
): Promise<VpicVinDecode> {
  const url = new URL(`https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValuesExtended/${encodeURIComponent(vin)}`);
  url.searchParams.set("format", "json");
  url.searchParams.set("modelyear", String(modelYear));

  let response: Response;
  try {
    response = await fetcher(url.toString(), {
      headers: { Accept: "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(10_000)
    });
  } catch (error) {
    if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
      throw new Error("NHTSA_TIMEOUT");
    }
    throw new Error("NHTSA_UNAVAILABLE");
  }

  if (!response.ok) throw new Error(`NHTSA_HTTP_${response.status}`);

  let first: Record<string, unknown>;
  try {
    const parsed = vpicResponseSchema.parse(await response.json());
    first = parsed.Results[0];
  } catch {
    throw new Error("NHTSA_INVALID_RESPONSE");
  }

  const providerErrorCode = boundedText(first.ErrorCode, 100);
  const providerMessage = boundedText(first.ErrorText, 500);
  const fields = {
    make: boundedText(first.Make),
    model: boundedText(first.Model),
    modelYear: boundedText(first.ModelYear, 8),
    bodyClass: boundedText(first.BodyClass),
    manufacturer: boundedText(first.Manufacturer),
    engineCylinders: boundedText(first.EngineCylinders, 40),
    displacementL: boundedText(first.DisplacementL, 40),
    fuelTypePrimary: boundedText(first.FuelTypePrimary),
    plantCountry: boundedText(first.PlantCountry)
  };
  const populatedFields = Object.values(fields).filter(Boolean).length;
  const nonZeroError = providerErrorCode?.split(",").some((code) => code.trim() !== "0") ?? false;

  return {
    status: populatedFields === 0 ? "NO_DATA" : nonZeroError ? "PARTIAL" : "DECODED",
    ...fields,
    providerErrorCode,
    providerMessage
  };
}
