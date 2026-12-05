// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.

// The same shapes as EmailAuth in database/quills/types.ts, which a route helper cannot import.
export type EmailAuthResult = "pass" | "fail" | "none";
export type EmailAuth = {
  spf: EmailAuthResult;
  dkim: EmailAuthResult;
  dmarc: EmailAuthResult;
  arc?: EmailAuthResult;
};

const MAX_COMMENT_PASSES = 10;

/** "pass", "fail" for a negative result, and "none" for no conclusive result. */
const results: Record<string, EmailAuthResult> = {
  pass: "pass",
  fail: "fail",
  softfail: "fail",
  hardfail: "fail",
  permerror: "fail",
};

const LEADING_METHOD_RE = /^\s*(spf|dkim|dmarc|arc)\s*=\s*([a-z]+)/i;

function withoutQuotesAndComments(value: string) {
  let text = value.replace(/"(?:[^"\\]|\\.)*"/g, '""');
  for (let pass = 0; pass < MAX_COMMENT_PASSES && text.includes("("); pass++)
    text = text.replace(/\([^()]*\)/g, " ");
  return text;
}

/**
 * Parses one Authentication-Results header value (RFC 8601).
 * Handles Exchange Online's authserv-id-less headers whose first segment starts with `spf=pass` (#301).
 */
export function parseAuthenticationResults(value: string) {
  const segments = withoutQuotesAndComments(value).split(";");
  const first = segments[0] ?? "";
  const isAuthservLess = LEADING_METHOD_RE.test(first);
  const authservId = isAuthservLess
    ? ""
    : (first.trim().split(/\s+/)[0]?.toLowerCase() ?? "");
  const parts = isAuthservLess ? segments : segments.slice(1);
  const found: Record<string, EmailAuthResult[]> = {};
  for (const part of parts) {
    const match = LEADING_METHOD_RE.exec(part);
    if (!match) continue;
    const method = match[1]!.toLowerCase();
    (found[method] ??= []).push(results[match[2]!.toLowerCase()] ?? "none");
  }
  const pick = (method: string): EmailAuthResult => {
    const list = found[method] ?? [];
    if (method !== "dkim") return list[0] ?? "none";
    return list.includes("pass")
      ? "pass"
      : list.includes("fail")
        ? "fail"
        : "none";
  };
  return {
    authservId,
    auth: {
      spf: pick("spf"),
      dkim: pick("dkim"),
      dmarc: pick("dmarc"),
      ...(found.arc ? { arc: pick("arc") } : {}),
    },
  };
}

/**
 * The results of the first Authentication-Results header from `trustedId`, in header order.
 * Null when no trusted ID is set or no such header exists.
 */
export function trustedEmailAuth(
  headers: readonly string[],
  trustedId: string,
): EmailAuth | null {
  const trusted = trustedId.trim().toLowerCase();
  if (!trusted) return null;
  for (const header of headers) {
    const parsed = parseAuthenticationResults(header);
    if (parsed.authservId === trusted) {
      return {
        spf: parsed.auth.spf,
        dkim: parsed.auth.dkim,
        dmarc: parsed.auth.dmarc,
      };
    }
  }
  return null;
}

function findPrimaryAuth(
  headers: readonly string[],
  allowed: ReadonlySet<string>,
  allowAuthservLess: boolean,
): EmailAuth | null {
  for (const header of headers) {
    const parsed = parseAuthenticationResults(header);
    const matched = parsed.authservId
      ? allowed.has(parsed.authservId)
      : allowAuthservLess;
    if (matched) return parsed.auth;
  }
  return null;
}

function mergeArcAuth(
  primary: EmailAuth,
  arcAuthHeaders: readonly string[],
): EmailAuth {
  for (const arcHeader of arcAuthHeaders) {
    const stripped = arcHeader.replace(/^\s*i\s*=\s*\d+\s*;\s*/i, "");
    const { auth } = parseAuthenticationResults(stripped);
    if (auth.dmarc === "pass" || auth.dkim === "pass") {
      return {
        spf: primary.spf === "pass" ? "pass" : auth.spf,
        dkim: primary.dkim === "pass" ? "pass" : auth.dkim,
        dmarc: primary.dmarc === "pass" ? "pass" : auth.dmarc,
      };
    }
  }
  return { spf: primary.spf, dkim: primary.dkim, dmarc: primary.dmarc };
}

/**
 * Provider-scoped Authentication-Results + ARC evaluator (#301):
 * - Matches `trustedIds` (or Exchange authserv-id-less top header when `allowAuthservLess` is true).
 * - Only trusts `ARC-Authentication-Results` when the top provider header reports `arc=pass`.
 */
export function evaluateProviderEmailAuth(input: {
  authHeaders: readonly string[];
  arcAuthHeaders?: readonly string[];
  trustedIds: readonly string[];
  allowAuthservLess?: boolean;
}): EmailAuth | null {
  const allowed = new Set(
    input.trustedIds.map((id) => id.trim().toLowerCase()).filter(Boolean),
  );
  const primary = findPrimaryAuth(
    input.authHeaders,
    allowed,
    Boolean(input.allowAuthservLess),
  );
  if (!primary) return null;
  if (primary.dmarc === "pass" || primary.arc !== "pass") {
    return { spf: primary.spf, dkim: primary.dkim, dmarc: primary.dmarc };
  }
  return mergeArcAuth(primary, input.arcAuthHeaders ?? []);
}
