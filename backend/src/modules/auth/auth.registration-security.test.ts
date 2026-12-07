import { beforeEach, describe, expect, it, vi } from "vitest";

const { transaction, hashPassword } = vi.hoisted(() => ({ transaction: vi.fn(), hashPassword: vi.fn() }));
vi.mock("../../lib/prisma", () => ({ prisma: { $transaction: transaction } }));
vi.mock("bcryptjs", () => ({ hash: hashPassword, compare: vi.fn() }));
vi.mock("../../shared/services/audit.service", () => ({ writeAudit: vi.fn() }));
vi.mock("./password-reset-email.service", () => ({ passwordResetEmailConfigured: vi.fn(() => false), sendPasswordResetEmail: vi.fn() }));
vi.mock("../../shared/security/tokens", () => ({ createTokenPair: vi.fn(() => ({ accessToken: "access-test", refreshToken: "refresh-test", refreshExpiresAt: new Date() })), getRefreshExpiresAt: vi.fn(() => new Date()), hashToken: vi.fn(() => "0".repeat(64)), hashesMatch: vi.fn(), verifyRefreshToken: vi.fn() }));

import { authService } from "./auth.service";

describe("registro público de talleres", () => {
  beforeEach(() => { vi.clearAllMocks(); hashPassword.mockResolvedValue("bcrypt-test-hash"); });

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

  it("persists separate acceptance events for the exact current terms and privacy versions", async () => {
    const publishedDocuments = [{ id: "doc-terms", type: "TERMS" }, { id: "doc-privacy", type: "PRIVACY_POLICY" }];
    const privacyConsent = { createMany: vi.fn().mockResolvedValue({ count: 2 }) };
    const session = { id: "session-1", userAgent: null, ipAddress: null, expiresAt: new Date(), lastUsedAt: new Date(), revokedAt: null, createdAt: new Date() };
    const user = { id: "user-1", name: "Synthetic Owner", email: "owner@example.test", role: "VEHICLE_OWNER", isActive: true, createdAt: new Date(), updatedAt: new Date() };
    transaction.mockImplementationOnce(async (callback: (client: unknown) => unknown) => callback({
      privacyDocument: { findMany: vi.fn().mockResolvedValue(publishedDocuments) },
      user: { findUnique: vi.fn().mockResolvedValue(null), create: vi.fn().mockResolvedValue(user) },
      privacyConsent,
      authSession: { create: vi.fn().mockResolvedValue(session), update: vi.fn().mockResolvedValue(session) }
    }));

    await authService.register({ name: user.name, email: user.email, password: "synthetic-password", role: "VEHICLE_OWNER", acceptedDocumentIds: ["doc-terms", "doc-privacy"] }, { requestId: "request-test" });

    expect(privacyConsent.createMany).toHaveBeenCalledWith({ data: expect.arrayContaining([
      expect.objectContaining({ userId: "user-1", documentId: "doc-terms", purpose: "TERMS_ACCEPTANCE", status: "GRANTED", method: "REGISTRATION_CHECKBOX" }),
      expect.objectContaining({ userId: "user-1", documentId: "doc-privacy", purpose: "PRIVACY_NOTICE_ACKNOWLEDGEMENT", status: "GRANTED", method: "REGISTRATION_CHECKBOX" })
    ]) });
  });
});
