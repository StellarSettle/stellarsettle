import { z } from "zod";
import { monitorConfig } from "./monitorConfig.js";
import { webOriginsSchema } from "./webOrigins.js";

/**
 * Startup environment validation (issue #345).
 *
 * The server previously booted with missing required variables (for example
 * the Soroban RPC URL or the contract id) and only failed later, deep inside
 * the event monitor, with an opaque RPC error. This module parses the
 * environment once at startup and reports every missing or invalid variable
 * in a single, actionable message before the server starts listening.
 */

/** Treat blank strings as unset so "CONTRACT_ID=" reads as missing, not "". */
const blankAsUnset = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

const requiredNonEmpty = (label: string) =>
  z.preprocess(
    blankAsUnset,
    z.string().min(1, `${label} must not be empty`),
  );

export const envSchema = z.object({
  HOST: z.string().default("127.0.0.1"),
  PORT: z.coerce.number().int().positive().default(8787),
  STELLAR_NETWORK: z.enum(["testnet", "mainnet"]).default("testnet"),
  // Required: the server cannot reach Soroban without an RPC endpoint.
  STELLAR_RPC_URL: z.preprocess(blankAsUnset, z.string().url()),
  // Required: the API surface is contract-backed; without an id every
  // contract route would have to answer 503 at runtime instead.
  STELLAR_CONTRACT_ID: requiredNonEmpty("STELLAR_CONTRACT_ID"),
  ...monitorConfig.shape,
  POLL_INTERVAL_MS: z.coerce.number().int().min(1000).default(5000),
  DATABASE_PATH: z.string().default("./data/stellarsettle.sqlite"),
  METADATA_API_KEY: z.string().default(""),
  WEB_ORIGIN: webOriginsSchema,
  // Issue #65: rate-limit env vars
  RATE_LIMIT_READ_MAX: z.coerce.number().int().positive().default(100),
  RATE_LIMIT_WRITE_MAX: z.coerce.number().int().positive().default(30),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
  CONTRACT_CACHE_TTL_MS: z.coerce.number().int().nonnegative().default(5_000),
});

export type AppConfig = z.infer<typeof envSchema>;

export class EnvValidationError extends Error {
  constructor(
    public readonly missing: string[],
    public readonly invalid: string[],
  ) {
    super(renderEnvError(missing, invalid));
    this.name = "EnvValidationError";
  }
}

function renderEnvError(missing: string[], invalid: string[]): string {
  const lines: string[] = ["Startup aborted: invalid environment configuration."];
  if (missing.length > 0) {
    lines.push(`Missing required environment variables: ${missing.join(", ")}`);
  }
  for (const problem of invalid) {
    lines.push(`Invalid environment variable: ${problem}`);
  }
  lines.push("Set them in the environment or in backend/.env (see backend/.env.example).");
  return lines.join("\n");
}

function describeIssues(error: z.ZodError, env: Record<string, string | undefined>): string[] {
  return error.issues.map((issue) => {
    const key = issue.path.join(".") || "env";
    if (env[key] === undefined) return key;
    return `${key} (${issue.message})`;
  });
}

/** Parses and validates the environment; throws `EnvValidationError` listing every problem. */
export function parseEnv(env: Record<string, string | undefined>): AppConfig {
  const parsed = envSchema.safeParse(env);
  if (parsed.success) return parsed.data;

  const missing: string[] = [];
  const invalid: string[] = [];
  for (const issue of parsed.error.issues) {
    const key = issue.path.join(".") || "env";
    if (env[key] === undefined) {
      if (!missing.includes(key)) missing.push(key);
    } else if (!invalid.includes(`${key} (${issue.message})`)) {
      invalid.push(`${key} (${issue.message})`);
    }
  }
  throw new EnvValidationError(missing, invalid);
}

/**
 * Loads the validated configuration or terminates the process with exit code 1
 * and a clear message listing the missing/invalid variables.
 */
export function loadConfig(
  env: Record<string, string | undefined> = process.env,
  fail: (message: string) => void = (message) => {
    console.error(message);
    process.exit(1);
  },
): AppConfig {
  try {
    return parseEnv(env);
  } catch (error) {
    if (error instanceof EnvValidationError) {
      fail(error.message);
    }
    throw error;
  }
}
