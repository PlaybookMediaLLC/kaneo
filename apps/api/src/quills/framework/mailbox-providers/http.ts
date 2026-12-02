import { withoutOutboundTelemetry } from "../../../utils/sensitive-outbound";
import { MailboxProviderError } from "./types";

const MAX_PROVIDER_RESPONSE_BYTES = 35 * 1024 * 1024;
const DEFAULT_TIMEOUT_MS = 30_000;

const ALLOWED_PROVIDER_HOSTS: Record<"gmail" | "microsoft365", RegExp> = {
  gmail: /^(oauth2|gmail)\.googleapis\.com$/i,
  microsoft365:
    /^(login\.microsoftonline\.com|graph\.microsoft\.com|outlook\.office\.com|outlook\.office365\.com)$/i,
};

export type FetchLike = (
  input: string | URL,
  init?: RequestInit,
) => Promise<Response>;

let testFetchOverride: FetchLike | null = null;

/** Test-only hook for injecting fake Gmail / Microsoft Graph HTTP protocol servers. */
export function setMailboxHttpFetchForTest(fn: FetchLike | null): void {
  testFetchOverride = fn;
}

/** Validates HTTPS-only and strict provider host allowlist (including `@odata.nextLink`/`@odata.deltaLink`). */
export function assertAllowedProviderUrl(
  provider: "gmail" | "microsoft365",
  rawUrl: string,
): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new MailboxProviderError("Invalid provider URL", {
      code: "ssrf_blocked",
      recoverable: false,
    });
  }
  if (parsed.protocol !== "https:") {
    throw new MailboxProviderError("Provider URL must use HTTPS", {
      code: "ssrf_blocked",
      recoverable: false,
    });
  }
  if (!ALLOWED_PROVIDER_HOSTS[provider].test(parsed.hostname)) {
    throw new MailboxProviderError(
      `Disallowed provider host: ${parsed.hostname}`,
      { code: "ssrf_blocked", recoverable: false },
    );
  }
  return parsed;
}

function parseRetryAfter(header: string | null): number | undefined {
  if (!header) return undefined;
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds > 0) return Math.ceil(seconds);
  const dateMs = Date.parse(header);
  if (!Number.isNaN(dateMs)) {
    return Math.max(1, Math.ceil((dateMs - Date.now()) / 1000));
  }
  return undefined;
}

async function readBoundedBytes(
  res: Response,
  maxBytes: number,
): Promise<Uint8Array> {
  const declared = Number(res.headers.get("content-length") ?? "0");
  if (Number.isFinite(declared) && declared > maxBytes) {
    throw new MailboxProviderError("Provider response exceeds size cap", {
      code: "bad_request",
      status: 413,
      recoverable: false,
    });
  }
  if (!res.body) return new Uint8Array(0);
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      throw new MailboxProviderError("Provider response exceeds size cap", {
        code: "bad_request",
        status: 413,
        recoverable: false,
      });
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

const MISSING_SCOPE_RE = /scope|accessisdenied|insufficient/i;

function mapHttpError(
  status: number,
  bodyText: string,
  retryAfter: number | undefined,
): MailboxProviderError {
  if (/invalid_grant|aadsts70000/i.test(bodyText)) {
    return new MailboxProviderError("OAuth refresh token revoked or expired", {
      code: "invalid_grant",
      status,
      recoverable: false,
    });
  }
  if (status === 403 && MISSING_SCOPE_RE.test(bodyText)) {
    return new MailboxProviderError("Missing required mailbox permissions", {
      code: "missing_scope",
      status,
      recoverable: false,
    });
  }
  const byStatus: Record<
    number,
    {
      msg: string;
      code: "auth_expired" | "not_found" | "cursor_expired" | "rate_limited";
      retry?: number;
    }
  > = {
    401: { msg: "Provider access token expired", code: "auth_expired" },
    404: { msg: "Provider resource not found", code: "not_found" },
    410: { msg: "Provider sync cursor expired", code: "cursor_expired" },
    429: {
      msg: "Provider rate limit exceeded",
      code: "rate_limited",
      retry: retryAfter ?? 60,
    },
  };
  const known = byStatus[status];
  if (known) {
    return new MailboxProviderError(known.msg, {
      code: known.code,
      status,
      retryAfterSeconds: known.retry,
      recoverable: true,
    });
  }
  return new MailboxProviderError(`Provider request failed (${status})`, {
    code: status >= 500 ? "network" : "bad_request",
    status,
    retryAfterSeconds: retryAfter,
    recoverable: status >= 500,
  });
}

export interface ProviderHttpRequest {
  provider: "gmail" | "microsoft365";
  url: string;
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  headers?: Record<string, string>;
  body?: string | Uint8Array;
  timeoutMs?: number;
  maxBytes?: number;
}

async function executeRawFetch(req: ProviderHttpRequest): Promise<Response> {
  const parsedUrl = assertAllowedProviderUrl(req.provider, req.url);
  const fetcher = testFetchOverride ?? fetch;
  try {
    return await withoutOutboundTelemetry(() =>
      fetcher(parsedUrl.toString(), {
        method: req.method ?? "GET",
        headers: req.headers,
        body: req.body ? (req.body as BodyInit) : undefined,
        redirect: "error",
        signal: AbortSignal.timeout(req.timeoutMs ?? DEFAULT_TIMEOUT_MS),
      }),
    );
  } catch (error) {
    if (error instanceof MailboxProviderError) throw error;
    throw new MailboxProviderError(
      error instanceof Error ? error.message : "Network error",
      { code: "network", recoverable: true },
    );
  }
}

export async function providerFetchJson<T>(
  req: ProviderHttpRequest,
): Promise<T> {
  const res = await executeRawFetch(req);
  const bytes = await readBoundedBytes(
    res,
    req.maxBytes ?? MAX_PROVIDER_RESPONSE_BYTES,
  );
  const text = Buffer.from(bytes).toString("utf8");
  if (!res.ok) {
    throw mapHttpError(
      res.status,
      text,
      parseRetryAfter(res.headers.get("retry-after")),
    );
  }
  if (res.status === 204 || !text.trim()) return undefined as T;
  return JSON.parse(text) as T;
}

export async function providerFetchBytes(
  req: ProviderHttpRequest,
): Promise<Uint8Array> {
  const res = await executeRawFetch(req);
  const bytes = await readBoundedBytes(
    res,
    req.maxBytes ?? MAX_PROVIDER_RESPONSE_BYTES,
  );
  if (!res.ok) {
    throw mapHttpError(
      res.status,
      Buffer.from(bytes).toString("utf8"),
      parseRetryAfter(res.headers.get("retry-after")),
    );
  }
  return bytes;
}
