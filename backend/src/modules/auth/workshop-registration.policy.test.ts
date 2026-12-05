import { describe, expect, it } from "vitest";
import { isValidWorkshopInvitation } from "./workshop-registration.policy";

describe("invitaciones de registro de talleres", () => {
  const secret = "codigo-de-invitacion-de-taller-con-alta-entropia-2026";

  it("falla cerrada si falta la invitación o la configuración del servidor", () => {
    expect(isValidWorkshopInvitation(undefined, secret)).toBe(false);
    expect(isValidWorkshopInvitation("codigo-sin-configuracion-suficiente", undefined)).toBe(false);
    expect(isValidWorkshopInvitation("codigo-sin-configuracion-suficiente", "corto")).toBe(false);
  });

  it("acepta únicamente el código configurado", () => {
    expect(isValidWorkshopInvitation(secret, secret)).toBe(true);
    expect(isValidWorkshopInvitation(`${secret}-incorrecto`, secret)).toBe(false);
  });
});
