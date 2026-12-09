import "dotenv/config";

import { z } from "zod";
import { parseCorsOrigins } from "./cors-origins";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
  DATABASE_URL: z.string().min(1).default("postgresql://engrain:engrain@localhost:5432/engrain"),
  DATABASE_SSL_CA_BASE64: z.preprocess(
    (value) => value === "" ? undefined : value,
    z.string().trim().max(65_536).regex(/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/).optional()
  ),
  EGOBYTES_ENABLED: z.enum(["true", "false"]).default("false").transform((value) => value === "true"),
  EGOBYTES_API_KEY: z.preprocess((value) => value === "" ? undefined : value, z.string().trim().min(1).optional()),
  EGOBYTES_REPORT_ENCRYPTION_KEY: z.preprocess((value) => value === "" ? undefined : value, z.string().trim().min(1).optional()),
  CORS_ORIGIN: z.string().min(1).default("http://localhost:5173"),
  ENABLE_SWAGGER: z.enum(["true", "false"]).default(process.env.NODE_ENV === "production" ? "false" : "true").transform((value) => value === "true"),
  JWT_ACCESS_SECRET: z.string().min(32).default("development-access-secret-change-before-production"),
  JWT_REFRESH_SECRET: z.string().min(32).default("development-refresh-secret-change-before-production"),
  JWT_ACCESS_TTL: z.string().default("15m"),
  JWT_REFRESH_TTL: z.string().default("7d"),
  AUTH_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1_000).default(15 * 60 * 1_000),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(100).default(10),
  AI_PROVIDER: z.enum(["local", "openai-compatible"]).default("local"),
  AI_API_BASE_URL: z.string().url().optional(),
  AI_API_KEY: z.string().min(1).optional(),
  AI_MODEL: z.string().trim().min(1).max(160).default("gpt-4.1-mini"),
  AI_REQUEST_TIMEOUT_MS: z.coerce.number().int().min(1_000).max(60_000).default(8_000),
  DEEPSEEK_BASE_URL: z.string().url().default("https://api.deepseek.com"),
  /** @deprecated Use DEEPSEEK_BASE_URL. Kept to preserve existing deployments. */
  DEEPSEEK_API_BASE_URL: z.string().url().optional(),
  DEEPSEEK_API_KEY: z.preprocess((value) => value === "" ? undefined : value, z.string().trim().min(1).optional()),
  DEEPSEEK_MODEL: z.string().trim().min(1).max(160).default("deepseek-flash"),
  DEEPSEEK_ADVANCED_MODEL: z.string().trim().min(1).max(160).default("deepseek-v4-pro"),
  DEEPSEEK_EXTERNAL_DATA_MINIMIZATION_APPROVED: z.enum(["true", "false"]).default("false").transform((value) => value === "true"),
  DEEPSEEK_REQUEST_TIMEOUT_MS: z.coerce.number().int().min(1_000).max(60_000).default(15_000),
  DEEPSEEK_MAX_OUTPUT_TOKENS: z.coerce.number().int().min(64).max(8_000).default(900),
  AI_AGENT_MAX_MODEL_CALLS: z.coerce.number().int().min(1).max(8).default(5),
  AI_AGENT_MAX_TOOL_CALLS: z.coerce.number().int().min(1).max(12).default(6),
  AI_AGENT_MAX_CONTEXT_CHARS: z.coerce.number().int().min(1_000).max(30_000).default(14_000),
  AI_AGENT_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1_000).default(15 * 60 * 1_000),
  AI_AGENT_RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(100).default(20),
  AI_CONTEXTUAL_ENABLED: z.enum(["true", "false"]).default(process.env.NODE_ENV === "test" ? "false" : "true").transform((value) => value === "true"),
  AI_CONTEXTUAL_DAILY_LIMIT: z.coerce.number().int().min(1).max(30).default(8),
  PREVENTIVE_WARNING_KM: z.coerce.number().int().min(0).max(50_000).default(500),
  PREVENTIVE_WARNING_DAYS: z.coerce.number().int().min(0).max(365).default(30),
  RAG_MAX_CHUNKS: z.coerce.number().int().min(1).max(20).default(8),
  RAG_MAX_CONTEXT_CHARS: z.coerce.number().int().min(1_000).max(30_000).default(12_000),
  CLOUDFLARE_ACCOUNT_ID: z.string().trim().min(1).optional(),
  CLOUDFLARE_WORKERS_AI_TOKEN: z.string().trim().min(1).optional(),
  CLEF_MODEL: z.enum(["clef", "clef-flash"]).default("clef"),
  CLEF_REQUEST_TIMEOUT_MS: z.coerce.number().int().min(1_000).max(60_000).default(8_000),
  JEV_MODE: z.enum(["auto", "real", "demo"]).default(process.env.NODE_ENV === "production" ? "real" : "auto"),
  JEV_PROVIDER: z.enum(["typesafe", "openrouter", "vercel"]).default("typesafe"),
  JEV_TIMEOUT_MS: z.coerce.number().int().min(1_000).max(60_000).optional(),
  JEV_MIN_CONFIDENCE: z.coerce.number().min(0).max(1).optional(),
  JEV_ROAD_RISK_THRESHOLD: z.coerce.number().min(0).max(1).optional(),
  JEV_CRITICAL_URGENCY_THRESHOLD: z.coerce.number().min(0).max(1).optional(),
  JEV_ALLOW_DEMO_FALLBACK: z.enum(["true", "false"]).default(process.env.NODE_ENV === "production" ? "false" : "true").transform((value) => value === "true"),
  OPENROUTER_API_KEY: z.preprocess((value) => value === "" ? undefined : value, z.string().trim().min(1).optional()),
  AI_GATEWAY_API_KEY: z.preprocess((value) => value === "" ? undefined : value, z.string().trim().min(1).optional()),
  /** @deprecated Use JEV_TIMEOUT_MS. Retained for deployments created before mode selection. */
  TYPESAFE_API_KEY: z.preprocess((value) => value === "" ? undefined : value, z.string().trim().min(1).optional()),
  TYPESAFE_MODEL: z.string().trim().min(1).max(160).default("jev-latest"),
  TYPESAFE_ENABLED: z.enum(["true", "false"]).default("true").transform((value) => value === "true"),
  /** @deprecated Use JEV_TIMEOUT_MS. */
  TYPESAFE_TIMEOUT_MS: z.coerce.number().int().min(1_000).max(60_000).optional(),
  /** @deprecated Use JEV_MIN_CONFIDENCE. */
  TYPESAFE_MIN_CONFIDENCE: z.coerce.number().min(0).max(1).optional(),
  /** @deprecated Use JEV_ROAD_RISK_THRESHOLD. */
  TYPESAFE_ROAD_RISK_THRESHOLD: z.coerce.number().min(0).max(1).optional(),
  /** @deprecated Use JEV_CRITICAL_URGENCY_THRESHOLD. */
  TYPESAFE_CRITICAL_URGENCY_THRESHOLD: z.coerce.number().min(0).max(1).optional(),
  PUBLIC_PASSPORT_URL: z.string().url().default("http://localhost:5173/passport"),
  PASSPORT_PUBLIC_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1_000).default(15 * 60 * 1_000),
  PASSPORT_PUBLIC_RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(1_000).default(60),
  EXTERNAL_CREDENTIAL_ENCRYPTION_KEY: z.string().trim().optional(),
  SUPABASE_URL: z.preprocess((value) => value === "" ? undefined : value, z.string().url().optional()),
  SUPABASE_SERVICE_ROLE_KEY: z.preprocess((value) => value === "" ? undefined : value, z.string().trim().min(1).optional()),
  SUPABASE_STORAGE_BUCKET: z.string().trim().min(1).default("vehicle-external-evidence"),
  RESEND_API_KEY: z.preprocess((value) => value === "" ? undefined : value, z.string().trim().min(1).optional()),
  AUTH_EMAIL_FROM: z.string().trim().email().optional(),
  PASSWORD_RESET_URL: z.string().url().optional(),
  WORKSHOP_SIGNUP_INVITE_SECRET: z.preprocess((value) => value === "" ? undefined : value, z.string().trim().min(32).max(256).optional()),
  /** Dedicated long-lived service credential for the three allowlisted n8n workflow endpoints. */
  N8N_WORKFLOW_API_KEY: z.preprocess((value) => value === "" ? undefined : value, z.string().trim().min(32).max(256).optional()),
  SUPABASE_STORAGE_SIGNED_URL_TTL_SECONDS: z.coerce.number().int().min(60).max(900).default(300)
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ");
  throw new Error(`Invalid environment configuration: ${details}`);
}

if (parsed.data.NODE_ENV === "production" && !process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL must be explicitly configured in production.");
}

if (
  parsed.data.NODE_ENV === "production" &&
  (parsed.data.JWT_ACCESS_SECRET.startsWith("development-") ||
    parsed.data.JWT_REFRESH_SECRET.startsWith("development-") ||
    parsed.data.JWT_ACCESS_SECRET.startsWith("change-me") ||
    parsed.data.JWT_REFRESH_SECRET.startsWith("change-me"))
) {
  throw new Error("JWT secrets must be replaced before running ENGRAIN in production.");
}

if (parsed.data.NODE_ENV === "production" && new URL(parsed.data.PUBLIC_PASSPORT_URL).hostname === "localhost") {
  throw new Error("PUBLIC_PASSPORT_URL must use the deployed frontend URL in production.");
}

if (parsed.data.NODE_ENV === "production" && (new URL(parsed.data.PUBLIC_PASSPORT_URL).protocol !== "https:" || parsed.data.JWT_ACCESS_SECRET === parsed.data.JWT_REFRESH_SECRET)) {
  throw new Error("Production requires an HTTPS public passport URL and distinct JWT secrets.");
}

if (parsed.data.NODE_ENV === "production" && parsed.data.PASSWORD_RESET_URL) {
  const passwordResetUrl = new URL(parsed.data.PASSWORD_RESET_URL);
  if (passwordResetUrl.protocol !== "https:" || passwordResetUrl.username || passwordResetUrl.password) {
    throw new Error("PASSWORD_RESET_URL must use HTTPS and must not contain credentials in production.");
  }
}

if (parsed.data.NODE_ENV === "production" && parsed.data.JEV_MODE === "demo" && !parsed.data.JEV_ALLOW_DEMO_FALLBACK) {
  throw new Error("JEV_MODE=demo in production requires explicit JEV_ALLOW_DEMO_FALLBACK=true and clear client-facing demo labeling.");
}

if (Boolean(parsed.data.SUPABASE_URL) !== Boolean(parsed.data.SUPABASE_SERVICE_ROLE_KEY)) {
  throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured together for private evidence storage.");
}

export const env = {
  ...parsed.data,
  JEV_TIMEOUT_MS: parsed.data.JEV_TIMEOUT_MS ?? parsed.data.TYPESAFE_TIMEOUT_MS ?? 5_000,
  JEV_MIN_CONFIDENCE: parsed.data.JEV_MIN_CONFIDENCE ?? parsed.data.TYPESAFE_MIN_CONFIDENCE ?? 0.75,
  JEV_ROAD_RISK_THRESHOLD: parsed.data.JEV_ROAD_RISK_THRESHOLD ?? parsed.data.TYPESAFE_ROAD_RISK_THRESHOLD ?? 0.8,
  JEV_CRITICAL_URGENCY_THRESHOLD: parsed.data.JEV_CRITICAL_URGENCY_THRESHOLD ?? parsed.data.TYPESAFE_CRITICAL_URGENCY_THRESHOLD ?? 0.65,
  TYPESAFE_TIMEOUT_MS: parsed.data.TYPESAFE_TIMEOUT_MS ?? parsed.data.JEV_TIMEOUT_MS ?? 5_000,
  TYPESAFE_MIN_CONFIDENCE: parsed.data.TYPESAFE_MIN_CONFIDENCE ?? parsed.data.JEV_MIN_CONFIDENCE ?? 0.75,
  TYPESAFE_ROAD_RISK_THRESHOLD: parsed.data.TYPESAFE_ROAD_RISK_THRESHOLD ?? parsed.data.JEV_ROAD_RISK_THRESHOLD ?? 0.8,
  TYPESAFE_CRITICAL_URGENCY_THRESHOLD: parsed.data.TYPESAFE_CRITICAL_URGENCY_THRESHOLD ?? parsed.data.JEV_CRITICAL_URGENCY_THRESHOLD ?? 0.65,
  CORS_ORIGINS: parseCorsOrigins(parsed.data.CORS_ORIGIN, parsed.data.NODE_ENV === "production")
};
