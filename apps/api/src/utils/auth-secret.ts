import { randomBytes } from "node:crypto";
import { resolveFileSecret } from "./file-secret";

export const MIN_AUTH_SECRET_LENGTH = 32;

let ephemeralTestSecret: string | null = null;

export function resolveAuthSecret(
  raw = resolveFileSecret("AUTH_SECRET"),
): string {
  const secret = raw ?? "";
  if (!secret) {
    throw new Error(
      "AUTH_SECRET is not set. Generate one with: openssl rand -hex 32",
    );
  }
  if (secret.length < MIN_AUTH_SECRET_LENGTH) {
    throw new Error(
      "AUTH_SECRET is less than 32 characters, please generate a new one.",
    );
  }
  return secret;
}

/**
 * Resolves the canonical runtime signing/sealing secret from `AUTH_SECRET`
 * (or `AUTH_SECRET_FILE`, falling back to `BETTER_AUTH_SECRET`).
 * Fails closed outside test mode so no hardcoded fallback secret ever exists.
 */
export function resolveRuntimeSecret(): string {
  const configured =
    resolveFileSecret("AUTH_SECRET") || resolveFileSecret("BETTER_AUTH_SECRET");
  if (configured) {
    return process.env.NODE_ENV === "test"
      ? configured
      : resolveAuthSecret(configured);
  }
  if (process.env.NODE_ENV === "test") {
    ephemeralTestSecret ??= randomBytes(32).toString("hex");
    return ephemeralTestSecret;
  }
  return resolveAuthSecret();
}
