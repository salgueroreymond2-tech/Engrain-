import { randomBytes } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";

import { AppError } from "../../shared/errors/app-error";

const originalKey = process.env.EXTERNAL_CREDENTIAL_ENCRYPTION_KEY;

afterEach(() => {
  if (originalKey === undefined) delete process.env.EXTERNAL_CREDENTIAL_ENCRYPTION_KEY;
  else process.env.EXTERNAL_CREDENTIAL_ENCRYPTION_KEY = originalKey;
});

describe("provider credential vault", () => {
  it("refuses to persist a provider secret without an encryption key", async () => {
    delete process.env.EXTERNAL_CREDENTIAL_ENCRYPTION_KEY;
    const { encryptProviderSecret } = await import("./credential-vault");
    expect(() => encryptProviderSecret("partner-secret")).toThrow(AppError);
  });

  it("encrypts and decrypts a credential without exposing the plaintext in storage", async () => {
    process.env.EXTERNAL_CREDENTIAL_ENCRYPTION_KEY = randomBytes(32).toString("base64");
    const { decryptProviderSecret, encryptProviderSecret } = await import("./credential-vault");
    const serialized = encryptProviderSecret("partner-secret");

    expect(serialized).not.toContain("partner-secret");
    expect(decryptProviderSecret(serialized)).toBe("partner-secret");
    expect(encryptProviderSecret("partner-secret")).not.toBe(serialized);
    const [version, iv, tag, ciphertext] = serialized.split(".");
    const badTag = Buffer.from(tag, "base64url");
    badTag[0] ^= 1;
    expect(() => decryptProviderSecret([version, iv, badTag.toString("base64url"), ciphertext].join("."))).toThrow(AppError);
    expect(() => decryptProviderSecret([version, "YQ", tag, ciphertext].join("."))).toThrow(AppError);
  });
});
