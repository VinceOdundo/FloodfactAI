import "server-only";
import { z } from "zod";

const optional = z.string().optional().transform((v) => v?.trim() || undefined);

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.url().default("http://localhost:3100"),
  DATABASE_URL: z.string().min(1).default("postgresql://postgres:postgres@localhost:5432/rekodi_dev"),
  // One secret; separate keys are derived from it for hashing, encryption and cookies.
  APP_SECRET: z.string().min(32).default("local-development-secret-never-use-in-production"),
  CRON_SECRET: optional,

  WHATSAPP_ACCESS_TOKEN: optional,
  WHATSAPP_PHONE_NUMBER_ID: optional,
  WHATSAPP_VERIFY_TOKEN: optional,
  WHATSAPP_APP_SECRET: optional,
  WHATSAPP_API_VERSION: z.string().default("v24.0"),
  WHATSAPP_NUMBER: optional, // public number, digits only

  ANTHROPIC_API_KEY: optional,
  ANTHROPIC_MODEL: z.string().default("claude-opus-5-6"),

  AI_HOURLY_LIMIT: z.coerce.number().int().min(0).default(30), // answers written by AI, across everyone

  // Any speech service with a Whisper-style POST /audio/transcriptions endpoint.
  TRANSCRIBE_URL: optional,
  TRANSCRIBE_API_KEY: optional,
  TRANSCRIBE_MODEL: z.string().default("whisper-large-v3"),

  FFMPEG_PATH: z.string().default("ffmpeg"),
  RETENTION_DAYS: z.coerce.number().int().min(1).max(365).default(30),
});

export type Env = z.infer<typeof schema>;

export function parseEnv(given: Record<string, string | undefined>): Env {
  // Vercel says which address the site is on.
  const host = given.VERCEL_PROJECT_PRODUCTION_URL;
  const source: Record<string, string | undefined> = { ...given, APP_URL: given.APP_URL || (host ? `https://${host}` : undefined) };
  const env = schema.parse(source);
  // `next build` also runs with NODE_ENV=production, but serves nobody.
  if (env.NODE_ENV === "production" && source.NEXT_PHASE !== "phase-production-build") {
    const missing = (["DATABASE_URL", "APP_SECRET", "APP_URL", "CRON_SECRET"] as const).filter((k) => !source[k]);
    if (missing.length) throw new Error(`Missing required settings: ${missing.join(", ")}`);
    if (env.WHATSAPP_ACCESS_TOKEN && !env.WHATSAPP_APP_SECRET) {
      throw new Error("WHATSAPP_APP_SECRET is required once WhatsApp is connected, or anyone could forge messages");
    }
  }
  return env;
}

export const env = parseEnv(process.env);
export const whatsappLive = () => Boolean(env.WHATSAPP_ACCESS_TOKEN && env.WHATSAPP_PHONE_NUMBER_ID);
