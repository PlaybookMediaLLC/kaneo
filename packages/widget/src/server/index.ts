/**
 * Zero-dependency server helpers for signing Quills widget HS256 identity tokens
 * across Node.js, Next.js (Node & Edge Runtime), Cloudflare Workers, Remix,
 * SvelteKit, Nuxt/Nitro, Astro, TanStack Start, Bun, and Deno.
 */

export interface QuillsCompanyClaim {
  id: string;
  name: string;
  domain?: string;
}

export interface QuillsIdentityClaims {
  /** Stable unique user identifier from your auth system. */
  sub: string;
  /** User email address. */
  email: string;
  name?: string | null;
  avatarURL?: string | null;
  companies?: readonly QuillsCompanyClaim[];
  segments?: readonly string[];
  traits?: Record<string, string | number | boolean | null | undefined>;
}

export interface SignQuillsTokenOptions {
  /** Token lifetime in seconds (1..3600, default 600). */
  ttlSeconds?: number;
  /** Override current Unix timestamp in seconds (for deterministic tests). */
  nowSeconds?: number;
}

const MAX_TTL_SECONDS = 3600;
const DEFAULT_TTL_SECONDS = 600;

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function encodeJson(value: unknown): string {
  return toBase64Url(new TextEncoder().encode(JSON.stringify(value)));
}

function sanitizeTraits(
  traits: NonNullable<QuillsIdentityClaims["traits"]>,
): Record<string, string | number | boolean> | undefined {
  const clean: Record<string, string | number | boolean> = {};
  for (const [key, val] of Object.entries(traits)) {
    if (val !== undefined && val !== null) clean[key] = val;
  }
  return Object.keys(clean).length ? clean : undefined;
}

function attachOptionalClaims(
  payload: Record<string, unknown>,
  claims: QuillsIdentityClaims,
): void {
  if (claims.name) payload.name = claims.name;
  if (claims.avatarURL) payload.avatarURL = claims.avatarURL;
  if (claims.companies?.length) {
    payload.companies = claims.companies.map((c) => ({
      id: c.id,
      name: c.name,
      ...(c.domain ? { domain: c.domain } : {}),
    }));
  }
  if (claims.segments?.length) payload.segments = [...claims.segments];
  if (claims.traits) {
    const clean = sanitizeTraits(claims.traits);
    if (clean) payload.traits = clean;
  }
}

function buildPayload(
  claims: QuillsIdentityClaims,
  options?: SignQuillsTokenOptions,
): Record<string, unknown> {
  const sub = claims.sub.trim();
  const email = claims.email.trim();
  if (!sub) throw new Error("Quills: claims.sub is required");
  if (!email) throw new Error("Quills: claims.email is required");
  const rawTtl = options?.ttlSeconds ?? DEFAULT_TTL_SECONDS;
  if (!Number.isFinite(rawTtl) || rawTtl < 1 || rawTtl > MAX_TTL_SECONDS) {
    throw new Error(
      `Quills: ttlSeconds must be between 1 and ${MAX_TTL_SECONDS}`,
    );
  }
  const iat = Math.floor(options?.nowSeconds ?? Date.now() / 1000);
  const exp = iat + Math.floor(rawTtl);
  const payload: Record<string, unknown> = { sub, email, iat, exp };
  attachOptionalClaims(payload, claims);
  return payload;
}

/**
 * Signs an HS256 JWT accepted by `POST /api/quills-public/{workspace}/widget/identify`.
 * Uses Web Crypto (`crypto.subtle`) so it runs in both Node.js 18+ and Edge/Worker runtimes.
 * Never call this in browser or client code; keep `secret` strictly server-side.
 */
export async function signQuillsIdentityToken(
  claims: QuillsIdentityClaims,
  secret: string,
  options?: SignQuillsTokenOptions,
): Promise<string> {
  return signWidgetPayload(buildPayload(claims, options), secret);
}

/** Sign only trusted server-side message copy and teammate choices for the authenticated subject. */
export async function signQuillsWrite(
  {
    workspaceId,
    product,
    visitorSub,
    teammateId,
    body,
  }: {
    workspaceId: string;
    product?: string;
    visitorSub: string;
    teammateId: string;
    body: string;
  },
  secret: string,
): Promise<string> {
  if (
    !workspaceId ||
    (product !== undefined &&
      (product.length > 48 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(product))) ||
    !visitorSub ||
    !teammateId ||
    !body.trim() ||
    body.length > 2000
  )
    throw new Error("Invalid widget write");
  const bytes = await globalThis.crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(body),
  );
  const bodyHash = Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  const iat = Math.floor(Date.now() / 1000);
  return signWidgetPayload(
    {
      aud: "quills.widget.write",
      workspaceId,
      product,
      visitorSub,
      teammateId,
      bodyHash,
      iat,
      exp: iat + 120,
      jti: globalThis.crypto.randomUUID(),
    },
    secret,
  );
}

async function signWidgetPayload(
  payload: Record<string, unknown>,
  secret: string,
) {
  if (!secret || typeof secret !== "string") {
    throw new Error("Quills: widget signing secret is required");
  }
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error("Quills: Web Crypto (crypto.subtle) is required");
  }
  const header = encodeJson({ alg: "HS256", typ: "JWT" });
  const body = encodeJson(payload);
  const unsigned = `${header}.${body}`;
  const enc = new TextEncoder();
  const key = await subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sigBuffer = await subtle.sign("HMAC", key, enc.encode(unsigned));
  return `${unsigned}.${toBase64Url(new Uint8Array(sigBuffer))}`;
}

export interface WebTokenHandlerOptions<TReq = Request> {
  /** Resolve the authenticated user for the incoming request, or null/undefined when signed out. */
  getUser: (
    request: TReq,
  ) =>
    | Promise<QuillsIdentityClaims | null | undefined>
    | QuillsIdentityClaims
    | null
    | undefined;
  /** Server-only `QUILLS_WIDGET_SECRET`. When absent, returns 204 so preview builds never crash. */
  secret: string | undefined;
  /** Token lifetime in seconds (default 600, max 3600). */
  ttlSeconds?: number;
}

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store",
  Vary: "Cookie, Authorization",
};

/**
 * Creates a Web Standard `(request: Request) => Promise<Response>` handler that returns:
 * - `204 No Content` when unauthenticated or when `secret` is unset
 * - `200 { token }` with `Cache-Control: private, no-store` when authenticated
 *
 * Works directly in Next.js App Router, Remix, React Router v7, TanStack Start,
 * SvelteKit, Astro, Nuxt/Nitro, Hono, Cloudflare Workers, Bun, and Deno.
 */
export function createQuillsWebTokenHandler<TReq = Request>(
  options: WebTokenHandlerOptions<TReq>,
): (request: TReq) => Promise<Response> {
  return async (request: TReq): Promise<Response> => {
    if (!options.secret) {
      return new Response(null, { status: 204, headers: NO_STORE_HEADERS });
    }
    const user = await options.getUser(request);
    if (!user?.sub?.trim() || !user.email?.trim()) {
      return new Response(null, { status: 204, headers: NO_STORE_HEADERS });
    }
    const token = await signQuillsIdentityToken(user, options.secret, {
      ttlSeconds: options.ttlSeconds,
    });
    return new Response(JSON.stringify({ token }), {
      status: 200,
      headers: {
        ...NO_STORE_HEADERS,
        "Content-Type": "application/json; charset=utf-8",
      },
    });
  };
}

export interface VerifyTokenDryRunResult {
  valid: boolean;
  warnings: Array<{ code: string; field: string }>;
  error?: string;
}

/**
 * Validates a signed identity token against Kaneo's read-only `/widget/verify-token` route
 * without creating any database user rows. Ideal for CI checks and setup verification.
 */
export async function verifyQuillsTokenDryRun(input: {
  instanceUrl: string;
  workspace: string;
  ssoToken: string;
  fetchImpl?: typeof fetch;
}): Promise<VerifyTokenDryRunResult> {
  const base = input.instanceUrl.replace(/\/+$/, "");
  const url = `${base}/api/quills-public/${encodeURIComponent(input.workspace)}/widget/verify-token`;
  const res = await (input.fetchImpl ?? fetch)(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ssoToken: input.ssoToken }),
  });
  const body = (await res.json().catch(() => null)) as {
    valid?: boolean;
    warnings?: Array<{ code: string; field: string }>;
    message?: string;
  } | null;
  if (!res.ok) {
    return {
      valid: false,
      warnings: [],
      error: body?.message ?? `HTTP ${res.status}`,
    };
  }
  return {
    valid: body?.valid === true,
    warnings: Array.isArray(body?.warnings) ? body.warnings : [],
  };
}

// Albus-branded aliases for server helpers and types.
export const signAlbusIdentityToken = signQuillsIdentityToken;
export const createAlbusWebTokenHandler = createQuillsWebTokenHandler;
export const verifyAlbusTokenDryRun = verifyQuillsTokenDryRun;
export type AlbusCompanyClaim = QuillsCompanyClaim;
export type AlbusIdentityClaims = QuillsIdentityClaims;
export type SignAlbusTokenOptions = SignQuillsTokenOptions;
