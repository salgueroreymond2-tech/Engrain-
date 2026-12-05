import { compare, hash } from "bcryptjs";
import { randomBytes } from "node:crypto";
import type { Prisma, User } from "../../generated/prisma/client";

import { prisma } from "../../lib/prisma";
import { AppError } from "../../shared/errors/app-error";
import { writeAudit } from "../../shared/services/audit.service";
import { passwordResetEmailConfigured, sendPasswordResetEmail } from "./password-reset-email.service";
import { env } from "../../config/env";
import { isValidWorkshopInvitation } from "./workshop-registration.policy";
import {
  createTokenPair,
  getRefreshExpiresAt,
  hashesMatch,
  hashToken,
  verifyRefreshToken
} from "../../shared/security/tokens";

type RegisterInput = {
  name: string; email: string; password: string;
  role?: "VEHICLE_OWNER" | "WORKSHOP_ADMIN";
  workshopName?: string; workshopInviteCode?: string; phone?: string; address?: string; acceptedDocumentIds?: string[];
};
type LoginInput = { email: string; password: string };
type ClientContext = { userAgent?: string; ipAddress?: string; requestId?: string };
type DbClient = Prisma.TransactionClient;
// Hash of a public placeholder, used only to avoid a fast path for missing users.
const NONEXISTENT_USER_HASH = "$2b$12$lgRNiw65pOL1jbu9BYdwIeE6ex0uDvL6xjI5DKfqkYqtDn.41.xmu";

export const publicUser = (user: User) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  isActive: user.isActive,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt
});

const publicSession = (session: {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  expiresAt: Date;
  lastUsedAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}) => ({
  id: session.id,
  userAgent: session.userAgent,
  ipAddress: session.ipAddress,
  expiresAt: session.expiresAt,
  lastUsedAt: session.lastUsedAt,
  revokedAt: session.revokedAt,
  createdAt: session.createdAt
});

const createSession = async (client: DbClient, user: User, context: ClientContext) => {
  const session = await client.authSession.create({
    data: {
      userId: user.id,
      refreshTokenHash: "0".repeat(64),
      userAgent: context.userAgent?.slice(0, 512),
      ipAddress: context.ipAddress?.slice(0, 64),
      expiresAt: getRefreshExpiresAt()
    }
  });
  const tokens = createTokenPair(user, session.id);

  await client.authSession.update({
    where: { id: session.id },
    data: { refreshTokenHash: hashToken(tokens.refreshToken), expiresAt: tokens.refreshExpiresAt }
  });

  return { ...tokens, sessionId: session.id };
};

export const authService = {
  async register(input: RegisterInput, context: ClientContext) {
    if (input.role === "WORKSHOP_ADMIN" && !isValidWorkshopInvitation(input.workshopInviteCode, env.WORKSHOP_SIGNUP_INVITE_SECRET)) {
      throw new AppError(403, "WORKSHOP_INVITATION_REQUIRED", "El registro de talleres requiere una invitación válida.");
    }
    const passwordHash = await hash(input.password, 12);

    return prisma.$transaction(async (transaction) => {
      const publishedLegalDocuments = await transaction.privacyDocument.findMany({
        where: { type: { in: ["TERMS", "PRIVACY_POLICY"] }, status: "PUBLISHED", effectiveAt: { lte: new Date() } },
        select: { id: true, type: true }, orderBy: { effectiveAt: "desc" }
      });
      const requiredTypes = ["TERMS", "PRIVACY_POLICY"] as const;
      const currentDocuments = requiredTypes.map((type) => publishedLegalDocuments.find((document) => document.type === type));
      if (currentDocuments.some((document) => !document)) {
        throw new AppError(503, "LEGAL_DOCUMENTS_INCOMPLETE", "Registration is temporarily unavailable until current terms and privacy documents are published.");
      }
      const requiredIds = currentDocuments.map((document) => document!.id).sort();
      const acceptedIds = [...new Set(input.acceptedDocumentIds ?? [])].sort();
      if (requiredIds.length !== acceptedIds.length || requiredIds.some((id, index) => id !== acceptedIds[index])) {
        throw new AppError(422, "LEGAL_ACCEPTANCE_REQUIRED", "Accept the current terms and privacy policy to register.");
      }
      const existing = await transaction.user.findUnique({ where: { email: input.email } });
      if (existing) {
        throw new AppError(409, "EMAIL_ALREADY_REGISTERED", "An account with this email already exists.");
      }

      const user = await transaction.user.create({
        data: { name: input.name, email: input.email, passwordHash, role: input.role ?? "VEHICLE_OWNER" }
      });
      if (currentDocuments.every(Boolean)) {
        await transaction.privacyConsent.createMany({ data: currentDocuments.map((document) => ({
          userId: user.id, documentId: document!.id,
          purpose: document!.type === "TERMS" ? "TERMS_ACCEPTANCE" : "PRIVACY_NOTICE_ACKNOWLEDGEMENT",
          status: "GRANTED" as const, method: "REGISTRATION_CHECKBOX", requestId: context.requestId, grantedAt: new Date()
        })) });
      }
      if (user.role === "WORKSHOP_ADMIN") {
        const workshopName = input.workshopName?.trim();
        if (!workshopName) throw new AppError(422, "WORKSHOP_NAME_REQUIRED", "A workshop name is required to create a workshop account.");
        const organization = await transaction.organization.create({
          data: { name: workshopName, type: "WORKSHOP", email: user.email, phone: input.phone?.trim() || undefined, address: input.address?.trim() || undefined }
        });
        await transaction.organizationMember.create({
          data: { organizationId: organization.id, userId: user.id, role: "WORKSHOP_ADMIN" }
        });
        const workshop = await transaction.workshop.create({
          data: { organizationId: organization.id, name: workshopName, phone: input.phone?.trim() || undefined, address: input.address?.trim() || undefined }
        });
        await writeAudit({
          actorUserId: user.id, organizationId: organization.id, action: "CREATE", entityType: "Organization", entityId: organization.id,
          requestId: context.requestId, ipAddress: context.ipAddress,
          metadata: { type: "WORKSHOP", source: "public_register", identityVerified: false }
        }, transaction);
        await writeAudit({
          actorUserId: user.id, organizationId: organization.id, action: "CREATE", entityType: "Workshop", entityId: workshop.id,
          requestId: context.requestId, ipAddress: context.ipAddress,
          metadata: { source: "public_register", identityVerified: false }
        }, transaction);
      }
      const tokens = await createSession(transaction, user, context);
      await writeAudit(
        {
          actorUserId: user.id,
          action: "CREATE",
          entityType: "User",
          entityId: user.id,
          requestId: context.requestId,
          ipAddress: context.ipAddress,
          metadata: { source: "register", role: user.role }
        },
        transaction
      );

      return { user: publicUser(user), ...tokens };
    });
  },

  async login(input: LoginInput, context: ClientContext) {
    const user = await prisma.user.findUnique({ where: { email: input.email } });
    const passwordMatches = await compare(input.password, user?.passwordHash ?? NONEXISTENT_USER_HASH);
    if (!user || !user.isActive || !passwordMatches) {
      throw new AppError(401, "INVALID_CREDENTIALS", "Email or password is incorrect.");
    }

    return prisma.$transaction(async (transaction) => {
      const tokens = await createSession(transaction, user, context);
      await writeAudit(
        {
          actorUserId: user.id,
          action: "LOGIN",
          entityType: "AuthSession",
          entityId: tokens.sessionId,
          requestId: context.requestId,
          ipAddress: context.ipAddress
        },
        transaction
      );
      return { user: publicUser(user), ...tokens };
    });
  },

  async requestPasswordReset(email: string) {
    if (!passwordResetEmailConfigured()) throw new AppError(503, "PASSWORD_RESET_UNAVAILABLE", "La recuperación por correo aún no está configurada.");
    const user = await prisma.user.findUnique({ where: { email }, select: { id: true, isActive: true } });
    if (!user?.isActive) return;
    const now = new Date();
    const recentSince = new Date(now.getTime() - 60_000);
    const recent = await prisma.passwordResetToken.findFirst({ where: { userId: user.id, usedAt: null, expiresAt: { gt: now }, createdAt: { gt: recentSince } }, select: { id: true } });
    if (recent) return;
    const token = randomBytes(32).toString("base64url");
    const tokenHash = hashToken(token);
    const expiresAt = new Date(now.getTime() + 30 * 60_000);
    let issued = false;
    await prisma.$transaction(async (transaction) => {
      const current = await transaction.passwordResetToken.findFirst({ where: { userId: user.id, usedAt: null, expiresAt: { gt: now }, createdAt: { gt: recentSince } }, select: { id: true } });
      if (current) return;
      await transaction.passwordResetToken.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: now } });
      await transaction.passwordResetToken.create({ data: { userId: user.id, tokenHash, expiresAt } });
      issued = true;
    });
    if (issued) void sendPasswordResetEmail(email, token).catch(() => console.error("Password reset email delivery failed."));
  },

  async completePasswordReset(token: string, password: string, requestId?: string) {
    const tokenHash = hashToken(token);
    const passwordHash = await hash(password, 12);
    const now = new Date();
    await prisma.$transaction(async (transaction) => {
      const reset = await transaction.passwordResetToken.findUnique({ where: { tokenHash }, select: { id: true, userId: true, expiresAt: true, usedAt: true, user: { select: { isActive: true } } } });
      if (!reset || reset.usedAt || reset.expiresAt <= now || !reset.user.isActive) throw new AppError(400, "PASSWORD_RESET_INVALID", "El enlace no es válido o ya venció. Solicita uno nuevo.");
      const consumed = await transaction.passwordResetToken.updateMany({ where: { id: reset.id, tokenHash, usedAt: null, expiresAt: { gt: now } }, data: { usedAt: now } });
      if (consumed.count !== 1) throw new AppError(400, "PASSWORD_RESET_INVALID", "El enlace no es válido o ya venció. Solicita uno nuevo.");
      await transaction.user.update({ where: { id: reset.userId }, data: { passwordHash } });
      await transaction.authSession.updateMany({ where: { userId: reset.userId, revokedAt: null }, data: { revokedAt: now } });
      await transaction.passwordResetToken.updateMany({ where: { userId: reset.userId, id: { not: reset.id }, usedAt: null }, data: { usedAt: now } });
      await writeAudit({ actorUserId: reset.userId, action: "UPDATE", entityType: "UserPassword", entityId: reset.userId, requestId, metadata: { source: "password_reset", sessionsRevoked: true } }, transaction);
    });
  },

  async refresh(refreshToken: string, context: ClientContext) {
    const claims = verifyRefreshToken(refreshToken);
    const session = await prisma.authSession.findFirst({
      where: { id: claims.sessionId, userId: claims.userId },
      include: { user: true }
    });

    if (!session || session.revokedAt || session.expiresAt <= new Date() || !session.user.isActive) {
      throw new AppError(401, "SESSION_REVOKED", "The session is no longer active.");
    }

    if (!hashesMatch(hashToken(refreshToken), session.refreshTokenHash)) {
      // No revocar una sesión que cambió después de leerla por una renovación concurrente.
      await prisma.authSession.updateMany({ where: { id: session.id, refreshTokenHash: session.refreshTokenHash, revokedAt: null }, data: { revokedAt: new Date() } });
      throw new AppError(401, "INVALID_TOKEN", "The refresh token is invalid.");
    }

    const tokens = createTokenPair(session.user, session.id);
    const rotated = await prisma.authSession.updateMany({
      where: { id: session.id, userId: claims.userId, refreshTokenHash: session.refreshTokenHash, revokedAt: null, expiresAt: { gt: new Date() }, user: { isActive: true } },
      data: {
        refreshTokenHash: hashToken(tokens.refreshToken),
        expiresAt: tokens.refreshExpiresAt,
        lastUsedAt: new Date(),
        userAgent: context.userAgent?.slice(0, 512),
        ipAddress: context.ipAddress?.slice(0, 64)
      }
    });
    if (rotated.count !== 1) throw new AppError(401, "INVALID_TOKEN", "The refresh token is invalid or has already been used.");

    return { user: publicUser(session.user), ...tokens, sessionId: session.id };
  },

  async getProfile(userId: string) {
    const user = await prisma.user.findFirst({ where: { id: userId, isActive: true } });
    if (!user) {
      throw new AppError(401, "INVALID_TOKEN", "The account associated with this token no longer exists.");
    }
    return publicUser(user);
  },

  async listSessions(userId: string) {
    const sessions = await prisma.authSession.findMany({
      where: { userId },
      select: {
        id: true,
        userAgent: true,
        ipAddress: true,
        expiresAt: true,
        lastUsedAt: true,
        revokedAt: true,
        createdAt: true
      },
      orderBy: { lastUsedAt: "desc" }
    });
    return sessions.map(publicSession);
  },

  async revokeSession(userId: string, sessionId: string, context: ClientContext) {
    await prisma.$transaction(async (transaction) => {
      const result = await transaction.authSession.updateMany({
        where: { id: sessionId, userId, revokedAt: null },
        data: { revokedAt: new Date() }
      });
      if (result.count === 0) throw new AppError(404, "SESSION_NOT_FOUND", "The requested session does not exist.");
      await writeAudit({
        actorUserId: userId,
        action: "LOGOUT",
        entityType: "AuthSession",
        entityId: sessionId,
        requestId: context.requestId,
        ipAddress: context.ipAddress
      }, transaction);
    });
  }
};
