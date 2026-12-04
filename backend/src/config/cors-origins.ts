export const parseCorsOrigins = (value: string, production: boolean): string[] => {
  const entries = value.split(",").map((item) => item.trim()).filter(Boolean);
  if (!entries.length) throw new Error("CORS_ORIGIN must contain at least one explicit origin.");
  return [...new Set(entries.map((entry) => {
    let parsed: URL;
    try { parsed = new URL(entry); } catch { throw new Error("CORS_ORIGIN must contain valid explicit origins."); }
    if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password || parsed.pathname !== "/" || parsed.search || parsed.hash || parsed.hostname.includes("*")) {
      throw new Error("CORS_ORIGIN must contain HTTP(S) origins without credentials, paths or wildcards.");
    }
    if (production && (parsed.protocol !== "https:" || ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname))) {
      throw new Error("CORS_ORIGIN must use deployed HTTPS origins in production.");
    }
    return parsed.origin;
  }))];
};
