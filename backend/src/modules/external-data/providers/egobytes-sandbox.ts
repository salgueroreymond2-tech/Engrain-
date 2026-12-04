import { z } from "zod";

// This client is intentionally limited to the provider's fictitious plates. It is
// not registered as a vehicle data provider or exposed through an HTTP route.
const demoPlate = z.enum(["DEMO001", "DEMO002", "DEMO003", "DEMO004", "DEMO404"]);
const optionalText = z.string().max(500).nullable().optional();
const presence = z.object({ posee: z.boolean().nullable().optional() }).nullable().optional();
const responseSchema = z.object({
  datos: z.object({
    vehiculo: z.object({ marca: optionalText, estilo: optionalText, ano_fabricacion: optionalText, color: optionalText, vin: optionalText, valor_hacienda: optionalText }).nullable().optional(),
    motor: z.object({ cilindrada: optionalText, cilindros: optionalText, combustible: optionalText }).nullable().optional(),
    gravamenes: presence,
    anotaciones: presence,
    vencimiento_dekra: z.object({ fecha: optionalText, estado: z.enum(["VIGENTE", "VENCIDA", "SIN_CONFIRMAR"]).nullable().optional() }).nullable().optional()
  }),
  completitud: optionalText
});

export type EgobytesSandboxResult = {
  provider: "EGOBYTES";
  isSimulated: true;
  data: z.infer<typeof responseSchema>["datos"];
  completeness: string | null;
};

export async function lookupEgobytesSandbox(plate: string, apiKey: string, fetcher: typeof fetch = fetch): Promise<EgobytesSandboxResult> {
  const checkedPlate = demoPlate.safeParse(plate);
  if (!checkedPlate.success) throw new Error("Only documented demo plates are permitted");
  if (!apiKey.trim()) throw new Error("A provider API key is required");

  let response: Response;
  try {
    response = await fetcher(`https://rnp.egobytes.com/api/v1/vehiculos/placa/${checkedPlate.data}`, {
      method: "GET",
      headers: { "X-API-Key": apiKey, Accept: "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(10_000)
    });
  } catch {
    throw new Error("Sandbox provider unavailable");
  }
  if (!response.ok) throw new Error(`Sandbox provider returned HTTP ${response.status}`);
  let body: unknown;
  try { body = await response.json(); } catch { throw new Error("Invalid sandbox provider response"); }
  const result = responseSchema.safeParse(body);
  if (!result.success) throw new Error("Invalid sandbox provider response");
  return { provider: "EGOBYTES", isSimulated: true, data: result.data.datos, completeness: result.data.completitud ?? null };
}
