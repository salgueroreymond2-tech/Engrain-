import { describe, expect, it } from "vitest";
import { parseCorsOrigins } from "./cors-origins";

describe("CORS origins", () => {
  it("allows explicit development origins and deduplicates them", () => {
    expect(parseCorsOrigins("http://localhost:5173, http://localhost:5173", false)).toEqual(["http://localhost:5173"]);
  });
  it("rejects wildcard, paths, credentials and insecure production origins", () => {
    for (const origin of ["*", "https://example.com/path", "https://user:pass@example.com", "http://example.com", "https://localhost"]) {
      expect(() => parseCorsOrigins(origin, true)).toThrow();
    }
    expect(parseCorsOrigins("https://engrain.example", true)).toEqual(["https://engrain.example"]);
  });
});
