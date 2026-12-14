const SECRET_VALUE_PATTERNS: ReadonlyArray<readonly [RegExp, string]> = [
  [
    /\bBearer\s+[A-Za-z0-9._~+/=-]{4,}(?![A-Za-z0-9._~+/=-])/gi,
    "Bearer [REDACTED]",
  ],
  [/\bwgt_[A-Za-z0-9._-]+(?![A-Za-z0-9._~+/=-])/g, "[REDACTED:wgt]"],
  [/\bqbi_[A-Za-z0-9._-]+(?![A-Za-z0-9._~+/=-])/g, "[REDACTED:qbi]"],
  [/\bsk-ant-[A-Za-z0-9._-]{8,}(?![A-Za-z0-9._~+/=-])/g, "[REDACTED:sk]"],
  [/\bsk-[A-Za-z0-9._-]{8,}(?![A-Za-z0-9._~+/=-])/g, "[REDACTED:sk]"],
];

const EXACT_SECRET_KEYS = new Set([
  "token",
  "secret",
  "apikey",
  "api_key",
  "password",
  "authorization",
  "bearer",
  "widgetsecret",
  "widget_secret",
  "installcode",
  "install_code",
  "accesstoken",
  "access_token",
  "refreshtoken",
  "refresh_token",
  "clientsecret",
  "client_secret",
  "privatekey",
  "private_key",
]);

const SECRET_KEY_SUFFIX = /(?:token|secret|apikey|api_key|password)$/i;

export function isSecretKey(key: string): boolean {
  const normalized = key.trim().toLowerCase();
  if (EXACT_SECRET_KEYS.has(normalized)) return true;
  if (normalized === "hassecret" || normalized === "has_secret") return false;
  if (normalized === "tokensource" || normalized === "token_source") {
    return false;
  }
  return SECRET_KEY_SUFFIX.test(normalized);
}

export function redactSecrets(text: string): string {
  let result = text;
  for (const [pattern, replacement] of SECRET_VALUE_PATTERNS) {
    result = result.replace(pattern, replacement);
  }
  return result;
}

export function redactDeep<T>(value: T): T {
  if (typeof value === "string") {
    return redactSecrets(value) as T;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => redactDeep(entry)) as T;
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (isSecretKey(key) && entry !== null && entry !== undefined) {
        out[key] = typeof entry === "object" ? redactDeep(entry) : "[REDACTED]";
      } else {
        out[key] = redactDeep(entry);
      }
    }
    return out as T;
  }
  return value;
}
