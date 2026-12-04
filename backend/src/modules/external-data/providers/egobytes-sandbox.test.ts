import { describe, expect, it, vi } from "vitest";
import { lookupEgobytesSandbox } from "./egobytes-sandbox";

describe("Egobytes isolated sandbox", () => {
  it("rejects real or malformed plates before any network request", async () => {
    const fetcher = vi.fn();
    for (const plate of ["ABC123", "DEMO001/../ABC123", "demo001", "DEMO005"]) {
      await expect(lookupEgobytesSandbox(plate, "test-key", fetcher)).rejects.toThrow("Only documented demo plates");
    }
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("minimizes the response, keeps unknown status unknown and labels it simulated", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ datos: {
      vehiculo: { marca: "TEST", ano_fabricacion: "2020" },
      motor: { combustible: "GASOLINA" },
      propietarios: [{ nombre: "PRIVATE", numero_identificacion: "PRIVATE-ID" }],
      gravamenes: { posee: null, items: [{ texto: "PRIVATE" }] },
      vencimiento_dekra: { estado: "SIN_CONFIRMAR", fecha: "2025-01-01" }
    }, completitud: "parcial" }), { status: 200 }));
    const result = await lookupEgobytesSandbox("DEMO002", "test-key", fetcher);
    expect(result).toMatchObject({ isSimulated: true, completeness: "parcial", data: { gravamenes: { posee: null }, vencimiento_dekra: { estado: "SIN_CONFIRMAR" } } });
    expect(JSON.stringify(result)).not.toContain("PRIVATE");
    const [url, options] = fetcher.mock.calls[0];
    expect(url).toBe("https://rnp.egobytes.com/api/v1/vehiculos/placa/DEMO002");
    expect(options.headers["X-API-Key"]).toBe("test-key");
    expect(options.redirect).toBe("error");
  });

  it("does not turn provider errors or malformed responses into success", async () => {
    await expect(lookupEgobytesSandbox("DEMO404", "key", vi.fn().mockResolvedValue(new Response("not found", { status: 404 })))).rejects.toThrow("HTTP 404");
    await expect(lookupEgobytesSandbox("DEMO001", "key", vi.fn().mockResolvedValue(new Response("{}", { status: 200 })))).rejects.toThrow("Invalid sandbox provider response");
    await expect(lookupEgobytesSandbox("DEMO001", "key", vi.fn().mockRejectedValue(new Error("secret detail")))).rejects.toThrow("Sandbox provider unavailable");
  });
});
