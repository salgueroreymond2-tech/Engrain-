import { describe, expect, it, vi } from "vitest";
import request from "supertest";
import { app } from "../../app";
import { fetchEgobytesReport, parseEgobytesReport } from "./egobytes-report";

describe("Egobytes vehicle report", () => {
  it("requires an authenticated session for both query and PDF", async () => {
    await request(app).post("/api/v1/vehicles/caaaaaaaaaaaaaaaaaaaaaaaa/egobytes-report").send({ plateClass: "particular" }).expect(401);
    await request(app).get("/api/v1/vehicles/caaaaaaaaaaaaaaaaaaaaaaaa/egobytes-report").expect(401);
    await request(app).post("/api/v1/vehicles/caaaaaaaaaaaaaaaaaaaaaaaa/egobytes-report/pdf").send({ reportId: "a".repeat(64) }).expect(401);
  });
  it("keeps unknown legal status and inspection state and removes unrelated personal fields", () => {
    const report = parseEgobytesReport({ datos: { vehiculo: { marca: "TEST", placa: "ABC123", valor_hacienda: "5000000" }, propietarios: [{ nombre: "Dueño", correo: "secret@example.test" }], gravamenes: { posee: null }, infracciones: { posee: true, items: [{ tipo: "REGISTRAL" }] }, vencimiento_dekra: { estado: "SIN_CONFIRMAR" }, estimaciones: { marchamo: { total: 123, referencial: true } }, untrusted: "not retained" }, completitud: "parcial" });
    expect(report.datos.gravamenes?.posee).toBeNull();
    expect(report.datos.infracciones).toMatchObject({ posee: true, items: [{ tipo: "REGISTRAL" }] });
    expect(report.datos.vehiculo?.valor_hacienda).toBe("5000000");
    expect(report.datos.vencimiento_dekra?.estado).toBe("SIN_CONFIRMAR");
    expect(report.datos.estimaciones?.marchamo?.referencial).toBe(true);
    expect(JSON.stringify(report)).not.toContain("secret@example.test");
    expect(JSON.stringify(report)).not.toContain("not retained");
  });
  it("sends credentials only in headers and never follows a redirect", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ datos: { vehiculo: { placa: "ABC123" } } }), { status: 200 }));
    await fetchEgobytesReport("ABC123", "particular", "private-key", fetcher);
    const [url, options] = fetcher.mock.calls[0];
    expect(url).toBe("https://rnp.egobytes.com/api/v1/vehiculos/placa/ABC123?clase=particular");
    expect(url).not.toContain("private-key");
    expect(options.headers["X-API-Key"]).toBe("private-key");
    expect(options.redirect).toBe("error");
  });
  it("fails closed for mock plates, bad responses and unavailable providers", async () => {
    const fetcher = vi.fn();
    await expect(fetchEgobytesReport("DEMO001", "particular", "key", fetcher)).rejects.toThrow("INVALID_PLATE");
    expect(fetcher).not.toHaveBeenCalled();
    await expect(fetchEgobytesReport("ABC123", "particular", "key", vi.fn().mockResolvedValue(new Response("{}", { status: 200 })))).rejects.toThrow("PROVIDER_INVALID_RESPONSE");
    await expect(fetchEgobytesReport("ABC123", "particular", "key", vi.fn().mockResolvedValue(new Response(JSON.stringify({ datos: { vehiculo: { placa: "ABC123" } }, sandbox: true }), { status: 200 })))).rejects.toThrow("PROVIDER_INVALID_RESPONSE");
    await expect(fetchEgobytesReport("ABC123", "particular", "key", vi.fn().mockResolvedValue(new Response("", { status: 404 })))).rejects.toThrow("PROVIDER_HTTP_404");
  });
});
