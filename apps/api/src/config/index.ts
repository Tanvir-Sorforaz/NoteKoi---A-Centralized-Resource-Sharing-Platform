import "dotenv/config";
import path from "node:path";
import { z } from "zod";

/** Treat an empty value in `.env` (`SMTP_HOST=`) as "not configured". */
const emptyToUndefined = (value: unknown): unknown =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

const optionalText = (label: string) =>
  z.preprocess(emptyToUndefined, z.string().trim().min(1, `${label} must not be empty when set`).optional());

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().max(65535).default(5000),
  WEB_ORIGIN: z.url("WEB_ORIGIN must be a valid URL").default("http://localhost:3000"),

  // PostgreSQL — the developer's local instance (never containerised).
  DATABASE_URL: z.url("DATABASE_URL must be a PostgreSQL connection string"),
  TEST_DATABASE_URL: z.preprocess(
    emptyToUndefined,
    z.url("TEST_DATABASE_URL must be a PostgreSQL connection string").optional(),
  ),

  REDIS_URL: z.url("REDIS_URL must be a valid URL").default("redis://localhost:6379"),

  // Auth (S1-B1): tokens are signed from here on, so the secret is mandatory.
  JWT_SECRET: z.preprocess(emptyToUndefined, z.string().min(32, "JWT_SECRET must be at least 32 characters")),
  JWT_EXPIRES_IN: z.string().trim().min(1).default("2h"),

  // Email (S1-B3). Optional in development/test (the mailer prints the OTP to the
  // console instead); mandatory in production — enforced below.
  SMTP_HOST: optionalText("SMTP_HOST"),
  SMTP_PORT: z.coerce.number().int().positive().max(65535).default(587),
  SMTP_USER: optionalText("SMTP_USER"),
  SMTP_PASS: optionalText("SMTP_PASS"),
  MAIL_FROM: optionalText("MAIL_FROM"),

  // Google Drive (OAuth 2.0 refresh token flow)
  GOOGLE_DRIVE_CLIENT_ID: optionalText("GOOGLE_DRIVE_CLIENT_ID"),
  GOOGLE_DRIVE_CLIENT_SECRET: optionalText("GOOGLE_DRIVE_CLIENT_SECRET"),
  GOOGLE_DRIVE_REFRESH_TOKEN: optionalText("GOOGLE_DRIVE_REFRESH_TOKEN"),
  GOOGLE_DRIVE_ROOT_FOLDER_ID: optionalText("GOOGLE_DRIVE_ROOT_FOLDER_ID"),

  // Legacy Service Account fallback
  GOOGLE_SERVICE_ACCOUNT_JSON: optionalText("GOOGLE_SERVICE_ACCOUNT_JSON"),
  DRIVE_ROOT_FOLDER_ID: optionalText("DRIVE_ROOT_FOLDER_ID"),
  GOOGLE_DRIVE_API_BASE_URL: z.url().default("https://www.googleapis.com/drive/v3"),

  // File storage (S3-B2). Drive is the provider in production; LOCAL driver for offline dev/tests.
  STORAGE_PROVIDER: z.preprocess(emptyToUndefined, z.enum(["LOCAL", "GOOGLE_DRIVE"]).optional()),
  STORAGE_DRIVER: z.preprocess(emptyToUndefined, z.enum(["google-drive", "local"]).optional()),
  LOCAL_STORAGE_DIR: z.string().trim().min(1).default("storage"),

  MAX_UPLOAD_MB: z.coerce.number().int().positive().max(200).default(50),
  UPLOAD_TOKEN_TTL_SECONDS: z.coerce.number().int().positive().max(3600).default(300),
  ANDROID_CLIENT_SECRET: optionalText("ANDROID_CLIENT_SECRET"),

  // Seed script only (S1-B14). Never used by the running API.
  SEED_PASSWORD: z.preprocess(
    emptyToUndefined,
    z.string().min(8, "SEED_PASSWORD must be at least 8 characters").optional(),
  ),

  // Tests only: keeps scripted integration runs under the per-IP limits.
  RATE_LIMIT_DISABLED: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
}).superRefine((value, ctx) => {
  const effectiveProvider =
    value.STORAGE_PROVIDER ??
    (value.STORAGE_DRIVER === "google-drive"
      ? "GOOGLE_DRIVE"
      : value.STORAGE_DRIVER === "local"
        ? "LOCAL"
        : undefined);

  if (effectiveProvider === "GOOGLE_DRIVE") {
    const isDriveInit = process.env.IS_DRIVE_INIT === "true";
    const missingOAuth = (
      ["GOOGLE_DRIVE_CLIENT_ID", "GOOGLE_DRIVE_CLIENT_SECRET", "GOOGLE_DRIVE_REFRESH_TOKEN"] as const
    ).filter((key) => !value[key]);

    const rootFolder = value.GOOGLE_DRIVE_ROOT_FOLDER_ID ?? value.DRIVE_ROOT_FOLDER_ID;

    if (missingOAuth.length > 0 && !value.GOOGLE_SERVICE_ACCOUNT_JSON) {
      ctx.addIssue({
        code: "custom",
        path: [missingOAuth[0] ?? "GOOGLE_DRIVE_CLIENT_ID"],
        message: `${missingOAuth.join(", ")} must be set when STORAGE_PROVIDER=GOOGLE_DRIVE`,
      });
    }

    if (!isDriveInit && !rootFolder) {
      ctx.addIssue({
        code: "custom",
        path: ["GOOGLE_DRIVE_ROOT_FOLDER_ID"],
        message: "GOOGLE_DRIVE_ROOT_FOLDER_ID must be set when STORAGE_PROVIDER=GOOGLE_DRIVE",
      });
    }
  }

  if (value.NODE_ENV !== "production") return;

  if (value.RATE_LIMIT_DISABLED) {
    ctx.addIssue({
      code: "custom",
      path: ["RATE_LIMIT_DISABLED"],
      message: "RATE_LIMIT_DISABLED must not be true in production",
    });
  }

  const missingSmtp = (["SMTP_HOST", "SMTP_USER", "SMTP_PASS", "MAIL_FROM"] as const).filter(
    (key) => !value[key],
  );

  if (missingSmtp.length > 0) {
    ctx.addIssue({
      code: "custom",
      path: [missingSmtp[0] ?? "SMTP_HOST"],
      message: `${missingSmtp.join(", ")} must be set in production (no console fallback for emails)`,
    });
  }

  if (!value.SEED_PASSWORD) {
    ctx.addIssue({
      code: "custom",
      path: ["SEED_PASSWORD"],
      message: "SEED_PASSWORD must be set in production (the seed script refuses to run without it)",
    });
  }

  if (effectiveProvider === "LOCAL") {
    ctx.addIssue({
      code: "custom",
      path: ["STORAGE_PROVIDER"],
      message: "STORAGE_PROVIDER=LOCAL is not allowed in production (files must live in Drive)",
    });
  }
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`)
    .join("\n");
  const message = `Invalid environment configuration:\n${details}\nFix the values in apps/api/.env (see apps/api/.env.example).`;
  console.error(message);
  throw new Error(message);
}

const env = parsed.data;

const smtpConfigured = Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
const oauthConfigured = Boolean(
  env.GOOGLE_DRIVE_CLIENT_ID && env.GOOGLE_DRIVE_CLIENT_SECRET && env.GOOGLE_DRIVE_REFRESH_TOKEN,
);
const serviceAccountConfigured = Boolean(env.GOOGLE_SERVICE_ACCOUNT_JSON);
const rootFolderId = env.GOOGLE_DRIVE_ROOT_FOLDER_ID ?? env.DRIVE_ROOT_FOLDER_ID;
const driveConfigured = Boolean((oauthConfigured || serviceAccountConfigured) && rootFolderId);

const effectiveStorageProvider: "LOCAL" | "GOOGLE_DRIVE" =
  env.STORAGE_PROVIDER ??
  (env.STORAGE_DRIVER === "google-drive"
    ? "GOOGLE_DRIVE"
    : env.STORAGE_DRIVER === "local"
      ? "LOCAL"
      : driveConfigured
        ? "GOOGLE_DRIVE"
        : "LOCAL");

/** Single source of truth for every environment value (never read process.env elsewhere). */
export const config = {
  nodeEnv: env.NODE_ENV,
  isProduction: env.NODE_ENV === "production",
  isTest: env.NODE_ENV === "test",
  port: env.PORT,
  webOrigin: env.WEB_ORIGIN,
  databaseUrl: env.DATABASE_URL,
  testDatabaseUrl: env.TEST_DATABASE_URL,
  redisUrl: env.REDIS_URL,
  jwt: {
    secret: env.JWT_SECRET,
    expiresIn: env.JWT_EXPIRES_IN,
  },
  smtp: {
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    user: env.SMTP_USER,
    pass: env.SMTP_PASS,
    from: env.MAIL_FROM,
    isConfigured: smtpConfigured,
  },
  drive: {
    clientId: env.GOOGLE_DRIVE_CLIENT_ID,
    clientSecret: env.GOOGLE_DRIVE_CLIENT_SECRET,
    refreshToken: env.GOOGLE_DRIVE_REFRESH_TOKEN,
    serviceAccountJson: env.GOOGLE_SERVICE_ACCOUNT_JSON,
    rootFolderId: rootFolderId,
    apiBaseUrl: env.GOOGLE_DRIVE_API_BASE_URL,
    isConfigured: driveConfigured,
  },
  storage: {
    provider: effectiveStorageProvider,
    driver: effectiveStorageProvider === "GOOGLE_DRIVE" ? ("google-drive" as const) : ("local" as const),
    localDir: path.resolve(env.LOCAL_STORAGE_DIR),
    uploadTokenTtlSeconds: env.UPLOAD_TOKEN_TTL_SECONDS,
  },
  maxUploadBytes: env.MAX_UPLOAD_MB * 1024 * 1024,
  androidClientSecret:
    env.ANDROID_CLIENT_SECRET ??
    (env.NODE_ENV === "production" ? undefined : "notekoi-android-dev-secret"),

  /** Dev seed script only (S1-B14). */
  seedPassword: env.SEED_PASSWORD,

  /** Only ever true in tests; config refuses it in production. */
  rateLimitDisabled: env.RATE_LIMIT_DISABLED,
} as const;

export type Config = typeof config;
