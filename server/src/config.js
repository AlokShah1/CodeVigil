import { z } from "zod";
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
if (process.env.NODE_ENV !== "test") {
  dotenv.config({ path: path.resolve(__dirname, "../../.env") });
  dotenv.config();
}

const baseSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  CLIENT_ORIGIN: z.string().min(1),
  MONGODB_URI: z.string().min(1),
  REDIS_URL: z.string().min(1),
  JWT_ACCESS_SECRET: z.string().min(16),
  JWT_REFRESH_SECRET: z.string().min(16),
  CSRF_SECRET: z.string().min(16),
  COOKIE_SECURE: z.preprocess((v) => { if (v === undefined || v === "") return undefined; if (typeof v === 'boolean') return v; return String(v) === 'true'; }, z.boolean().optional().default(false)),
  COOKIE_SAMESITE: z.enum(["lax", "strict", "none"]).default("lax"),
  COOKIE_DOMAIN: z.string().optional().default(""),
  STAGING_DIR: z.string().min(1).default("./staging"),
  WORKER_TMP_DIR: z.string().min(1).default("./tmp"),
  MAX_UPLOAD_BYTES: z.coerce.number().int().positive().default(5 * 1024 * 1024),
  MAX_ZIP_ENTRIES: z.coerce.number().int().positive().default(500),
  MAX_ZIP_TOTAL_BYTES: z.coerce.number().int().positive().default(20 * 1024 * 1024),
  MAX_ZIP_ENTRY_BYTES: z.coerce.number().int().positive().default(1024 * 1024),
  MAX_ZIP_RATIO: z.coerce.number().positive().default(100),
  SCAN_MAX_FILES: z.coerce.number().int().positive().default(500),
  SCAN_MAX_TOTAL_BYTES: z.coerce.number().int().positive().default(10 * 1024 * 1024),
  SCAN_MAX_FILE_BYTES: z.coerce.number().int().positive().default(512 * 1024),
  SCAN_MAX_DURATION_MS: z.coerce.number().int().positive().default(120000),
  SCAN_CONCURRENCY: z.coerce.number().int().positive().default(2),
  ENABLE_EMBEDDED_WORKER: z.preprocess((v) => {
    if (v === undefined || v === "") return undefined;
    if (typeof v === "boolean") return v;
    return String(v) !== "false";
  }, z.boolean().optional().default(true)),
  PER_USER_ACTIVE_SCANS: z.coerce.number().int().positive().default(2),
  PER_USER_SCANS_PER_HOUR: z.coerce.number().int().positive().default(10),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GOOGLE_CALLBACK_URL: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  GITHUB_CLIENT_ID: z.string().optional(),
  GITHUB_CLIENT_SECRET: z.string().optional(),
  GITHUB_CALLBACK_URL: z.string().optional(),
  RESEND_FROM_EMAIL: z.string().optional(),
  RESEND_TEST_MODE: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  RESEND_TEST_EMAIL: z.string().optional(),
  GITHUB_USER_AGENT: z.string().default("CodeVigil/1.0"),
  GITHUB_TOKEN: z.string().optional(),
  OSV_API_URL: z.string().url().default("https://api.osv.dev/v1"),
  SCAN_RETENTION_DAYS: z.coerce.number().int().positive().default(30),
  SESSION_RETENTION_DAYS: z.coerce.number().int().positive().default(30),
});

function withTestDefaults(source) {
  if (source.NODE_ENV !== "test") return source;
  return {
    CLIENT_ORIGIN: "http://localhost:5173",
    MONGODB_URI: "mongodb://127.0.0.1:27017/codevigil_test",
    REDIS_URL: "redis://127.0.0.1:6379",
    JWT_ACCESS_SECRET: "test-access-secret-123456",
    JWT_REFRESH_SECRET: "test-refresh-secret-123456",
    CSRF_SECRET: "test-csrf-secret-123456",
    ...source,
    COOKIE_SECURE: source.COOKIE_SECURE ?? "false",
  };
}

export function loadEnv(source = process.env) {
  const src = withTestDefaults(source);
  const parsed = baseSchema.safeParse(src);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${issues}`);
  }
  const env = parsed.data;
  env.clientOrigins = env.CLIENT_ORIGIN.split(",").map((s) => s.trim()).filter(Boolean);
  if (env.clientOrigins.length === 0) {
    throw new Error("Invalid environment configuration: CLIENT_ORIGIN must include at least one origin");
  }
  if (env.NODE_ENV === "production") {
    if (source.COOKIE_SECURE !== "true") {
      throw new Error("Invalid environment configuration: COOKIE_SECURE must be true in production");
    }
  }
  return env;
}

let _env;
try {
  _env = loadEnv(process.env);
} catch (e) {
  if (process.env.NODE_ENV === "test") {
    _env = loadEnv({ NODE_ENV: "test" });
  } else {
    throw e;
  }
}
export const env = _env;
