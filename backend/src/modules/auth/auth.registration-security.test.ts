import { beforeEach, describe, expect, it, vi } from "vitest";

const { transaction } = vi.hoisted(() => ({ transaction: vi.fn() }));
vi.mock("../../lib/prisma", () => ({ prisma: { $transaction: transaction } }));
vi.mock("bcryptjs", () => ({ hash: vi.fn(), compare: vi.fn() }));
vi.mock("../../shared/services/audit.service", () => ({ writeAudit: vi.fn() }));
vi.mock("./password-reset-email.service", () => ({ passwordResetEmailConfigured: vi.fn(() => false), sendPasswordResetEmail: vi.fn() }));

import { authService } from "./auth.service";

describe("registro público de talleres", () => {
  beforeEach(() => vi.clearAllMocks());

  it("rechaza un rol administrativo si no se presenta una invitación aprobada", async () => {
    await expect(authService.register({
      name: "Taller de prueba", email: "taller@example.invalid", password: "password123",
      role: "WORKSHOP_ADMIN", workshopName: "Taller de prueba"
    }, {})).rejects.toMatchObject({ statusCode: 403, code: "WORKSHOP_INVITATION_REQUIRED" });
    expect(transaction).not.toHaveBeenCalled();
  });

  it("falla cerrado cuando no hay términos o política vigentes para aceptar", async () => {
    transaction.mockImplementationOnce(async (callback: (client: unknown) => unknown) => callback({
      privacyDocument: { findMany: vi.fn().mockResolvedValue([]) }
    }));
    await expect(authService.register({
      name: "Propietario de prueba", email: "owner@example.invalid", password: "password123", role: "VEHICLE_OWNER"
    }, {})).rejects.toMatchObject({ statusCode: 503, code: "LEGAL_DOCUMENTS_INCOMPLETE" });
  });
});
