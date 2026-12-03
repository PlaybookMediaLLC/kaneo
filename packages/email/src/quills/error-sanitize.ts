const REDACTION_PATTERNS: ReadonlyArray<readonly [RegExp, string]> = [
  // Authorization / Proxy-Authorization headers (Bearer, Basic, Digest, etc.)
  [
    /\b(?:proxy-)?authorization\s*:\s*(?:bearer|basic|digest|token)\s+(?:"[^"]*"|'[^']*'|[^\s,;'"`]+)/gi,
    "Authorization: [redacted]",
  ],
  [
    /\b(?:proxy-)?authorization\s*:\s*(?:"[^"]*"|'[^']*'|[^\s,;'"`]+)/gi,
    "Authorization: [redacted]",
  ],
  // Standalone Bearer auth tokens
  [/\bbearer\s+[A-Za-z0-9._~+/=-]{4,}/gi, "[redacted]"],
  // Standalone Basic auth blobs (require base64-like mixed case, digits, or +/= to avoid English prose)
  [
    /\b[Bb][Aa][Ss][Ii][Cc]\s+(?=[A-Za-z0-9+/=]{8,}(?:\s|$))(?=\S*(?:[0-9+/=]|[a-z][A-Z]))[A-Za-z0-9+/=]+/g,
    "[redacted]",
  ],
  // SMTP AUTH commands carrying credentials
  [
    /\b(auth\s+(?:plain|login|cram-md5|xoauth2))\s+[A-Za-z0-9._~+/=-]+/gi,
    "$1 [redacted]",
  ],
  // URLs containing userinfo credentials (e.g. smtps://user:pass@host)
  [/\b([a-z][a-z0-9+.-]*:\/\/)[^/\s@]+:[^/\s@]+@/gi, "$1[redacted]@"],
  // Resend API keys and AWS access key IDs
  [/\bre_[A-Za-z0-9_]{8,}\b/g, "[redacted]"],
  [/\bAKIA[0-9A-Z]{16}\b/g, "[redacted]"],
  // Key-value secret pairs (password=..., api_key: ..., token=..., secret=...)
  [
    /\b(api[_-]?key|x-api-key|access[_-]?token|auth[_-]?token|token|secret|password|passwd|pass)(\s*[:=]\s*)(?:"[^"]*"|'[^']*'|[^\s,;'"`]+)/gi,
    "$1$2[redacted]",
  ],
];

const MAX_ERROR_DETAIL_LENGTH = 300;

/**
 * Extract a sanitized, single-line summary from an email transport error.
 * Never inspects arbitrary SDK error properties (such as HTTP headers or
 * request configs) and redacts tokens, API keys, URL credentials, and SMTP
 * AUTH payloads before logging or persisting to `email_log.error`.
 */
export function safeEmailErrorDetail(error: unknown): string {
  const raw =
    error instanceof Error
      ? error.message || error.name
      : typeof error === "string"
        ? error
        : "";

  let sanitized = raw.replace(/[\r\n\t]+/g, " ").trim();
  if (!sanitized) return "send failed";

  for (const [pattern, replacement] of REDACTION_PATTERNS) {
    sanitized = sanitized.replace(pattern, replacement);
  }

  return sanitized.length > MAX_ERROR_DETAIL_LENGTH
    ? `${sanitized.slice(0, MAX_ERROR_DETAIL_LENGTH - 1)}…`
    : sanitized;
}
