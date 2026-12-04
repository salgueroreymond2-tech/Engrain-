import { describe, expect, it } from "vitest";
import jwt from "jsonwebtoken";
import { env } from "../../config/env";

import { createTokenPair, verifyAccessToken, verifyRefreshToken } from "./tokens";

describe("session JWT tokens", () => {
  it("binds both tokens to the same user, role and session while keeping token types distinct", () => {
    const pair = createTokenPair({ id: "cm4auth000000000000000001", role: "VEHICLE_OWNER" }, "cm4session0000000000000001");

    expect(verifyAccessToken(pair.accessToken)).toMatchObject({
      userId: "cm4auth000000000000000001",
      role: "VEHICLE_OWNER",
      sessionId: "cm4session0000000000000001",
      type: "access"
    });
    expect(verifyRefreshToken(pair.refreshToken)).toMatchObject({
      userId: "cm4auth000000000000000001",
      sessionId: "cm4session0000000000000001",
      type: "refresh"
    });
    expect(() => verifyAccessToken(pair.refreshToken)).toThrow("invalid or expired");
  });

  it("emite tokens de renovación diferentes incluso en el mismo segundo", () => {
    const user = { id: "cm4auth000000000000000001", role: "VEHICLE_OWNER" as const };
    const first = createTokenPair(user, "cm4session0000000000000001");
    const second = createTokenPair(user, "cm4session0000000000000001");
    expect(first.refreshToken).not.toBe(second.refreshToken);
  });

  it("rechaza algoritmos no autorizados, firmas incorrectas y tokens vencidos", () => {
    const claims = { role: "VEHICLE_OWNER", sessionId: "session-1", type: "access" };
    const unsupported = jwt.sign(claims, env.JWT_ACCESS_SECRET, { algorithm: "HS384", subject: "user-1", expiresIn: "15m" });
    const wrongSignature = jwt.sign(claims, "un-secreto-distinto-para-la-prueba", { algorithm: "HS256", subject: "user-1", expiresIn: "15m" });
    const expired = jwt.sign({ ...claims, exp: Math.floor(Date.now() / 1000) - 60 }, env.JWT_ACCESS_SECRET, { algorithm: "HS256", subject: "user-1" });
    for (const token of [unsupported, wrongSignature, expired]) expect(() => verifyAccessToken(token)).toThrow("invalid or expired");
  });
});
