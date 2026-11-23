import { describe, expect, it } from "vitest";
import { vehiclePhotoMatches } from "./vehicle-photo.validation";

describe("vehicle photo signature validation", () => {
  it("accepts supported image signatures", () => {
    expect(vehiclePhotoMatches("image/jpeg", Buffer.from([0xff, 0xd8, 0x00, 0xff, 0xd9]))).toBe(true);
    expect(vehiclePhotoMatches("image/png", Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))).toBe(true);
    expect(vehiclePhotoMatches("image/webp", Buffer.from("RIFF1234WEBP"))).toBe(true);
  });

  it("rejects a mismatched signature and unsupported formats", () => {
    expect(vehiclePhotoMatches("image/png", Buffer.from("not a png"))).toBe(false);
    expect(vehiclePhotoMatches("image/gif", Buffer.from("GIF89a"))).toBe(false);
  });
});
