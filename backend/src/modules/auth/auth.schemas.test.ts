import { describe, expect, it } from "vitest";
import { loginSchema, registerSchema } from "./auth.schemas";

describe("Validación de autenticación", () => {
  it("impide que un registro envíe una contraseña que bcrypt truncaría", () => {
    const data = { name: "Prueba", email: "prueba@example.com" };
    expect(registerSchema.safeParse({ ...data, password: "a".repeat(72) }).success).toBe(true);
    expect(registerSchema.safeParse({ ...data, password: "a".repeat(73) }).success).toBe(false);
    expect(registerSchema.safeParse({ ...data, password: "á".repeat(37) }).success).toBe(false);
    expect(loginSchema.safeParse({ email: data.email, password: "a".repeat(73) }).success).toBe(true);
  });

  it("permite los roles de registro previstos y rechaza roles privilegiados", () => {
    const data = { name: "Prueba", email: "prueba@example.com", password: "password123" };
    expect(registerSchema.parse({ ...data, role: "VEHICLE_OWNER" }).role).toBe("VEHICLE_OWNER");
    expect(registerSchema.parse({ ...data, role: "WORKSHOP_ADMIN", workshopName: "Taller" }).role).toBe("WORKSHOP_ADMIN");
    expect(registerSchema.safeParse({ ...data, role: "SUPER_ADMIN" }).success).toBe(false);
  });
});
