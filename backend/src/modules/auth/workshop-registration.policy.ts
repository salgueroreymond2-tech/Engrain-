import { createHash, timingSafeEqual } from "node:crypto";

/** Invitation values are compared as fixed-length digests and are never persisted or logged. */
export const isValidWorkshopInvitation = (provided: string | undefined, configured: string | undefined): boolean => {
  if (!provided || !configured || Buffer.byteLength(configured, "utf8") < 32) return false;
  const providedDigest = createHash("sha256").update(provided, "utf8").digest();
  const configuredDigest = createHash("sha256").update(configured, "utf8").digest();
  return timingSafeEqual(providedDigest, configuredDigest);
};
