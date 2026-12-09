import { beforeEach, describe, expect, it, vi } from "vitest";
import { createHash } from "node:crypto";

const mocks = vi.hoisted(() => {
  const prisma: Record<string, any> = {
    privacyDocument: { findMany: vi.fn(), findUnique: vi.fn(), findFirst: vi.fn(), create: vi.fn(), updateMany: vi.fn(), update: vi.fn() },
    privacyConsent: { findMany: vi.fn(), create: vi.fn() },
    privacyRequest: { create: vi.fn(), findMany: vi.fn(), findFirst: vi.fn(), findUnique: vi.fn(), update: vi.fn(), groupBy: vi.fn() },
    privacyRequestAction: { create: vi.fn(), findFirst: vi.fn() },
    n8nWorkflowEvent: { create: vi.fn() },
    notification: { upsert: vi.fn() },
    vehicleOwnership: { count: vi.fn(), findMany: vi.fn() }, maintenanceRecord: { count: vi.fn(), findMany: vi.fn() }, workOrder: { count: vi.fn(), findMany: vi.fn() }, serviceEvidence: { count: vi.fn(), findMany: vi.fn() }, authSession: { count: vi.fn() }, vehiclePassport: { count: vi.fn() }, aIConversation: { count: vi.fn() },
    user: { findUnique: vi.fn() },
    $transaction: vi.fn(), $queryRaw: vi.fn()
  };
  return { prisma, compare: vi.fn(), writeAudit: vi.fn() };
});

vi.mock("../../lib/prisma", () => ({ prisma: mocks.prisma }));
vi.mock("bcryptjs", () => ({ compare: mocks.compare }));
vi.mock("../../shared/services/audit.service", () => ({ writeAudit: mocks.writeAudit }));

import { AppError } from "../../shared/errors/app-error";
import { privacyGovernanceService } from "./privacy.service";

describe("privacy governance persistence", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.prisma.$transaction.mockImplementation((operation: (client: typeof mocks.prisma) => unknown) => operation(mocks.prisma));
    mocks.compare.mockResolvedValue(true);
    mocks.prisma.privacyRequest.findFirst.mockResolvedValue(null);
  });

  it("creates legal documents as drafts and hashes the exact content", async () => {
    mocks.prisma.privacyDocument.create.mockImplementation(async ({ data }) => ({ id: "doc1", type: data.type, version: data.version, title: data.title, contentSha256: data.contentSha256, status: data.status, effectiveAt: data.effectiveAt, createdAt: new Date() }));
    const content = "Texto de documento legal, pendiente de revisión responsable y publicación explícita.";
    const result = await privacyGovernanceService.createDraft({ id: "admin", role: "SUPER_ADMIN" }, { type: "TERMS", version: "1.0", title: "Términos", content, effectiveAt: new Date("2026-12-04") });
    expect(result.status).toBe("DRAFT");
    expect(mocks.prisma.privacyDocument.create.mock.calls[0][0].data.contentSha256).toMatch(/^[a-f0-9]{64}$/);
    expect(mocks.writeAudit).toHaveBeenCalledWith(expect.objectContaining({ entityType: "PrivacyDocument", metadata: expect.objectContaining({ status: "DRAFT" }) }));
  });

  it("retires an older published version before publishing the reviewed draft", async () => {
    const content = "Reviewed terms content whose hash is checked before publishing this version.";
    const contentSha256 = createHash("sha256").update(content, "utf8").digest("hex");
    mocks.prisma.privacyDocument.findUnique.mockResolvedValue({ id: "doc1", type: "TERMS", version: "2", status: "DRAFT", content, effectiveAt: new Date("2026-12-01"), contentSha256 });
    mocks.prisma.privacyDocument.update.mockResolvedValue({ id: "doc1", type: "TERMS", version: "2", title: "Terms", content, contentSha256, effectiveAt: new Date(), publishedAt: new Date() });
    await privacyGovernanceService.publishDocument("doc1", { id: "admin", role: "SUPER_ADMIN" }, { legalReviewConfirmed: true, rationale: "Reviewed by legal owner, approval record REF-12." });
    expect(mocks.prisma.privacyDocument.updateMany).toHaveBeenCalledWith({ where: { type: "TERMS", status: "PUBLISHED" }, data: { status: "RETIRED" } });
    expect(mocks.prisma.privacyDocument.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: "PUBLISHED", publishedByUserId: "admin" }) }));
  });

  it("does not record an optional consent without a current published notice", async () => {
    mocks.prisma.privacyDocument.findFirst.mockResolvedValue(null);
    await expect(privacyGovernanceService.setConsent("user1", { purpose: "MARKETING_EMAILS", documentId: "notice1", granted: true })).rejects.toMatchObject({ code: "ACTIVE_PRIVACY_NOTICE_REQUIRED" });
    expect(mocks.prisma.privacyConsent.create).not.toHaveBeenCalled();
  });

  it("requires password reauthentication and records a privacy request without storing the password", async () => {
    mocks.prisma.user.findUnique.mockResolvedValue({ id: "user1", passwordHash: "bcrypt", isActive: true });
    mocks.prisma.privacyRequest.create.mockResolvedValue({ id: "req1", type: "DELETION", status: "UNDER_REVIEW", scope: "ACCOUNT", description: "Please review my account deletion request.", requestedCorrection: null, identityVerifiedAt: new Date(), createdAt: new Date(), updatedAt: new Date() });
    await privacyGovernanceService.createRequest("user1", { type: "DELETION", scope: "ACCOUNT", description: "Please review my account deletion request.", password: "secret" });
    expect(mocks.compare).toHaveBeenCalledWith("secret", "bcrypt");
    const createArg = mocks.prisma.privacyRequest.create.mock.calls[0][0];
    expect(JSON.stringify(createArg)).not.toContain("secret");
    expect(createArg.data.status).toBe("UNDER_REVIEW");
    expect(createArg.data.identityVerifiedAt).toBeInstanceOf(Date);
  });

  it("returns an existing account deletion request only after password verification and without duplicate events", async () => {
    mocks.prisma.user.findUnique.mockResolvedValue({ id: "user1", passwordHash: "bcrypt", isActive: true });
    const pending = { id: "pending", type: "DELETION", scope: "ACCOUNT", status: "UNDER_REVIEW", identityVerifiedAt: new Date() };
    mocks.prisma.privacyRequest.findFirst.mockResolvedValue(pending);
    await expect(privacyGovernanceService.createRequest("user1", { type: "DELETION", scope: "ACCOUNT", description: "Solicito eliminar mi cuenta.", password: "synthetic" })).resolves.toEqual(pending);
    expect(mocks.compare).toHaveBeenCalledWith("synthetic", "bcrypt");
    expect(mocks.prisma.$queryRaw).toHaveBeenCalledOnce();
    expect(mocks.prisma.privacyRequest.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ subjectUserId: "user1", scope: "ACCOUNT" }) }));
    expect(mocks.prisma.privacyRequest.create).not.toHaveBeenCalled();
    expect(mocks.prisma.n8nWorkflowEvent.create).not.toHaveBeenCalled();
  });

  it("rejects a wrong password before looking up or creating a deletion request", async () => {
    mocks.prisma.user.findUnique.mockResolvedValue({ id: "user1", passwordHash: "bcrypt", isActive: true });
    mocks.compare.mockResolvedValue(false);
    await expect(privacyGovernanceService.createRequest("user1", { type: "DELETION", scope: "ACCOUNT", description: "Solicito eliminar mi cuenta.", password: "incorrect" })).rejects.toMatchObject({ code: "REAUTHENTICATION_FAILED" });
    expect(mocks.prisma.privacyRequest.findFirst).not.toHaveBeenCalled();
    expect(mocks.prisma.privacyRequest.create).not.toHaveBeenCalled();
  });

  it("rejects direct completion and only permits a reasoned review from UNDER_REVIEW", async () => {
    mocks.prisma.privacyRequest.findUnique.mockResolvedValue({ id: "req1", type: "DELETION", status: "UNDER_REVIEW", identityVerifiedAt: new Date() });
    mocks.prisma.privacyRequest.update.mockResolvedValue({ id: "req1", status: "APPROVED" });
    await expect(privacyGovernanceService.reviewRequest("req1", { id: "admin", role: "SUPER_ADMIN" }, { status: "APPROVED", rationale: "Reviewed dependencies, holding for legal rules." })).resolves.toBeTruthy();
    expect(mocks.prisma.privacyRequest.update.mock.calls[0][0].data.status).toBe("APPROVED");
    mocks.prisma.privacyRequest.findUnique.mockResolvedValue({ id: "req1", type: "DELETION", status: "COMPLETED" });
    await expect(privacyGovernanceService.reviewRequest("req1", { id: "admin", role: "SUPER_ADMIN" }, { status: "APPROVED", rationale: "This should not be permitted." })).rejects.toMatchObject({ code: "INVALID_PRIVACY_REQUEST_TRANSITION" });
  });

  it("does not approve a privacy request without verified identity", async () => {
    mocks.prisma.privacyRequest.findUnique.mockResolvedValue({ id: "req1", type: "DELETION", status: "UNDER_REVIEW", identityVerifiedAt: null });
    await expect(privacyGovernanceService.reviewRequest("req1", { id: "admin", role: "SUPER_ADMIN" }, { status: "APPROVED", rationale: "Reviewed the case but identity is still unverified." })).rejects.toMatchObject({ code: "PRIVACY_IDENTITY_VERIFICATION_REQUIRED" });
    expect(mocks.prisma.privacyRequest.update).not.toHaveBeenCalled();
  });

  it("restricts administrative document access to super administrators", async () => {
    await expect(privacyGovernanceService.adminDocuments({ id: "owner", role: "VEHICLE_OWNER" })).rejects.toBeInstanceOf(AppError);
    expect(mocks.prisma.privacyDocument.findMany).not.toHaveBeenCalled();
  });

  it("blocks export lookup for requests belonging to another account", async () => {
    mocks.prisma.privacyRequest.findFirst.mockResolvedValue(null);
    await expect(privacyGovernanceService.accessExport("user-a", "request-of-user-b")).rejects.toMatchObject({ code: "PRIVACY_REQUEST_NOT_FOUND" });
    expect(mocks.prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it("requires an approved request before preparing personal data for export", async () => {
    mocks.prisma.privacyRequest.findFirst.mockResolvedValue({ id: "req1", type: "ACCESS", scope: "PROFILE", status: "UNDER_REVIEW", identityVerifiedAt: new Date() });
    await expect(privacyGovernanceService.accessExport("user1", "req1")).rejects.toMatchObject({ code: "ACCESS_EXPORT_NOT_APPROVED" });
    expect(mocks.prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it("exports only the requested account category and audits counts, not export content", async () => {
    mocks.prisma.privacyRequest.findFirst.mockResolvedValue({ id: "req1", type: "ACCESS", scope: "PROFILE", status: "APPROVED", identityVerifiedAt: new Date() });
    mocks.prisma.user.findUnique.mockResolvedValue({ id: "user1", name: "Example User", email: "example@example.test", role: "VEHICLE_OWNER", createdAt: new Date() });
    const result = await privacyGovernanceService.accessExport("user1", "req1");
    expect(result.includedCategories).toEqual(["PROFILE"]);
    expect(result).not.toHaveProperty("currentVehicleOwnerships");
    expect(result).not.toHaveProperty("consents");
    expect(mocks.prisma.vehicleOwnership.findMany).not.toHaveBeenCalled();
    expect(mocks.writeAudit).toHaveBeenCalledWith(expect.objectContaining({ metadata: expect.objectContaining({ scope: "PROFILE", recordCounts: expect.any(Object) }) }), mocks.prisma);
  });

  it("returns a labeled dry-run dependency summary without executing deletions", async () => {
    mocks.prisma.privacyRequest.findUnique.mockResolvedValue({ id: "req1", type: "DELETION", status: "UNDER_REVIEW", subjectUserId: "user1", identityVerifiedAt: new Date() });
    for (const table of ["vehicleOwnership", "maintenanceRecord", "workOrder", "serviceEvidence", "authSession", "vehiclePassport", "aIConversation"]) mocks.prisma[table].count.mockResolvedValue(2);
    const impact = await privacyGovernanceService.deletionImpact("req1", { id: "admin", role: "SUPER_ADMIN" });
    expect(impact).toMatchObject({ mode: "DRY_RUN", changesApplied: false, counts: { currentVehicles: 2, maintenanceRecordsCreated: 2 } });
    expect(mocks.prisma.privacyRequestAction.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ action: "DELETION_IMPACT_DRY_RUN" }) }));
    expect(mocks.prisma.privacyRequest.update).not.toHaveBeenCalled();
  });

  it("does not expose deletion impact for a request without verified identity", async () => {
    mocks.prisma.privacyRequest.findUnique.mockResolvedValue({ id: "req1", type: "DELETION", status: "UNDER_REVIEW", subjectUserId: "user1", identityVerifiedAt: null });
    await expect(privacyGovernanceService.deletionImpact("req1", { id: "admin", role: "SUPER_ADMIN" })).rejects.toMatchObject({ code: "DELETION_IMPACT_NOT_AVAILABLE" });
    expect(mocks.prisma.vehicleOwnership.count).not.toHaveBeenCalled();
  });
});
