import { z } from "zod";

const text = z.string().max(2000).nullable().optional();
const field = z.union([text, z.number(), z.boolean()]);
const legalEntry = z.object({ tipo: field, descripcion: field, tomo: field, asiento: field, secuencia: field, fecha: field, fecha_inclusion: field, fecha_levantamiento: field, autoridad_judicial: field, boleta: field, en_tramite: field });
const legal = z.object({ posee: z.boolean().nullable().optional(), items: z.array(legalEntry).max(100).optional(), nota: text }).nullable().optional();
const estimate = z.object({ anio: z.number().int().optional(), total: z.number().nonnegative().optional(), moneda: text, referencial: z.boolean().optional() }).nullable().optional();
const schema = z.object({
  datos: z.object({
    vehiculo: z.object({ placa: text, marca: text, estilo: text, ano_fabricacion: text, vin: text, color: text, valor_hacienda: text }).nullable().optional(),
    motor: z.object({ numero_motor: text, marca: text, modelo: text, cilindrada: text, cilindros: text, combustible: text, potencia: text }).nullable().optional(),
    propietarios: z.array(z.object({ nombre: text, tipo_identificacion: text, numero_identificacion: text })).max(30).optional(),
    gravamenes: legal, anotaciones: legal, levantamientos: legal, infracciones: legal,
    vencimiento_dekra: z.object({ fecha: text, estado: z.enum(["VIGENTE", "VENCIDA", "SIN_CONFIRMAR"]).nullable().optional(), tipo: text, calculada_el: text, nota: text }).nullable().optional(),
    estimaciones: z.object({ marchamo: estimate, traspaso: estimate }).nullable().optional()
  }),
  completitud: text,
  cobrada: z.boolean().optional(),
  sandbox: z.boolean().optional()
});
export type EgobytesData = z.infer<typeof schema>;
export const parseEgobytesReport = (body: unknown): EgobytesData => schema.parse(body);

export async function fetchEgobytesReport(plate: string, plateClass: "particular" | "CL" | "MOT", apiKey: string, fetcher: typeof fetch = fetch): Promise<EgobytesData> {
  if (!/^[A-Z0-9]{1,10}$/.test(plate) || /^DEMO/i.test(plate)) throw new Error("INVALID_PLATE");
  const url = new URL(`https://rnp.egobytes.com/api/v1/vehiculos/placa/${plate}`);
  url.searchParams.set("clase", plateClass);
  let response: Response;
  try {
    response = await fetcher(url.toString(), { headers: { "X-API-Key": apiKey, Accept: "application/json" }, redirect: "error", signal: AbortSignal.timeout(15_000) });
  } catch { throw new Error("PROVIDER_UNAVAILABLE"); }
  if (!response.ok) throw new Error(`PROVIDER_HTTP_${response.status}`);
  try {
    const result = parseEgobytesReport(await response.json());
    if (result.sandbox === true) throw new Error("Simulation cannot be used as a real report");
    return result;
  } catch { throw new Error("PROVIDER_INVALID_RESPONSE"); }
}
