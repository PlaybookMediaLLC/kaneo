import { AsyncLocalStorage } from "node:async_hooks";
import { createHash } from "node:crypto";
import type { RouteHandler } from "@hono/zod-openapi";
import type { Context, MiddlewareHandler } from "hono";
import { HTTPException } from "hono/http-exception";
import {
  QuillsWorkspaceUnavailable,
  withQuillsAudience,
  withQuillsSigned,
  type Database,
  type QuillsActor,
} from "../../database/quills/client";
import { ApiError } from "../../errors/api-error";
import { validationError } from "../../errors/validation-error";

const actorStorage = new AsyncLocalStorage<QuillsActor>();
/** The authenticated teammate/app actor for the active `defineQuillsRoute` call, if any. */
export function currentQuillsActor(): QuillsActor | undefined {
  return actorStorage.getStore();
}
/** For a handler that finds an invalid input the schema cannot see, such as a CSV row. */
export { validationError };
import { boundedRequestBody } from "../../utils/bounded-request-body";
import {
  createRoute,
  errorResponse,
  jsonResponse,
  z,
  type BaseVariables,
} from "../../openapi";
import type { PermissionMap } from "../../utils/role-permissions";
import { requireWorkspacePermission } from "../../utils/require-workspace-permission";
import { isLimitedCollaboratorMemberRole } from "../../utils/task-share-access";
import { workspaceAccess } from "../../utils/workspace-access-middleware";
import {
  recordQuillsChange,
  recordQuillsChanges,
  type ChangeRequestContext,
  type changeSchema,
} from "../events";
import { wakeQuillsWorkspace } from "../jobs/wake-hook";
import { withQuillsRequest, type QuillsAction } from "../with-quills-request";
import { resolveWidgetSelfOrigin } from "../widget/self-origin";
import { appKey, boundApp, confineKey, type AppCapability } from "./app";
import { prefersBrowserNavigation } from "./browser-navigation";
import {
  callerActor,
  enforceRateLimit,
  readCredentials,
  requestMeta,
  resolveCaller,
  type QuillsAudience,
  type QuillsCaller,
  type RequestMeta,
} from "./audience";
import { registry } from "./registry";
import { routeTag } from "./route-tag";
import {
  deliverySeen,
  internalTokenValid,
  recordDelivery,
  unauthorized,
  type Located,
  type SignedRequest,
  type SignedVerifier,
} from "./signed";
import { readClientIp } from "../../utils/client-ip";
import { settings } from "../../database/quills/schema/auth";
import {
  isOriginAllowed,
  isSpamBlocked,
  readWidgetAntiSpam,
} from "./anti-spam";
import { addressBlocked } from "./ip-block";

export type { Database, QuillsActor };
/** One change that a route's `event` records. */
export type QuillsChange = z.input<typeof changeSchema>;

type Method = "get" | "post" | "put" | "delete" | "patch";
type Env = {
  Variables: BaseVariables & {
    workspaceId: string;
    workspaceMemberRole?: string | null;
  };
};
// Tuples keep `any` (AnyQuillsRoute) on the teammate side instead of a union.
type RouteEnv<A> = [A] extends ["teammate" | "app"]
  ? Env
  : { Variables: BaseVariables };
type Errors = Partial<Record<400 | 403 | 404 | 409 | 422 | 502, string>>;
/**
 * "app": a sidebar app, the owner of an API key that an active app of the workspace holds (framework/app.ts).
 * "signed": a machine caller that a verifier in signed.ts checks. "internal": the instance's own job waker.
 */
type Audience = "teammate" | "app" | QuillsAudience | "signed" | "internal";
/** The path parameter that names the workspace: an authorized ID for teammates, an ID or slug otherwise. */
type Scope<A> = [A] extends ["teammate" | "app"] ? "workspaceId" : "workspace";
/** Signed and internal routes name no workspace in the path: the credential (or nothing) decides it. */
type MachinePath<A, Path extends string> = [A] extends ["signed"]
  ? `/signed${Path}`
  : [A] extends ["internal"]
    ? `/internal${Path}`
    : [A] extends ["app"]
      ? `/{workspaceId}/apps${Path}`
      : `/{${Scope<A>}}${Path}`;
type Output<S> = S extends z.ZodType ? z.output<S> : undefined;
/** Signed routes read at most this much body: the bytes are kept for the signature check. */
const SIGNED_BODY_BYTES = 1_048_576;
/** A `textBody` route reads at most this much body. */
const TEXT_BODY_BYTES = 8192;
/** Content types of a raw (non-JSON) response. */
export type RawType = "application/rss+xml" | "application/xml" | "text/html";

export type QuillsRouteInput<P, Q, B> = {
  params: Output<P>;
  query: Output<Q>;
  body: Output<B>;
  workspaceId: string;
  /** Teammate routes: the request's API-key scope; null without a key or for an unscoped key. */
  apiKeyScope?: PermissionMap | null;
  /** Teammate routes: true when the caller holds the limited_collaborator role. */
  isLimitedCollaborator?: boolean;
};

type SignedRedirectInput<P, Q> = {
  params: Output<P>;
  query: Output<Q>;
};

type SignedRedirect<P, Q, R extends z.ZodType> = {
  /** The fixed web result page for a successful or replayed request. */
  success: (result: z.output<R>, input: SignedRedirectInput<P, Q>) => string;
  /** The fixed web result page for an expected HTTP failure. */
  failure: (status: number, input: SignedRedirectInput<P, Q>) => string;
};

export type QuillsRouteDeclaration<
  M extends Method,
  Path extends string,
  P extends z.ZodObject,
  Q extends z.ZodObject | undefined,
  B extends z.ZodType | undefined,
  R extends z.ZodType,
  E extends Errors,
  L,
  A extends Audience = "teammate",
  V = unknown,
  H = undefined,
  C = undefined,
  X extends RawType | undefined = undefined,
> = {
  /**
   * Who calls the route. "teammate" (default) runs through withQuillsRequest under /quills.
   * "portal", "widget" and "public" mount under /quills-public through withQuillsAudience;
   * framework/audience.ts resolves their caller. "signed" mounts under /quills-public/signed
   * through withQuillsSigned after `verifier` checks the caller. "internal" mounts under
   * /quills-public/internal, opens no transaction and is hidden from the OpenAPI document.
   * "app" runs the teammate path under /quills/{workspaceId}/apps, with the app gate of framework/app.ts.
   */
  audience?: A;
  /** App only: the capability that the bound app must hold. */
  capability?: AppCapability;
  /**
   * Teammate only: refuse a request made with an API key (403 SESSION_REQUIRED), as Kaneo's own API
   * key management does. For a route that creates or changes a credential.
   */
  sessionOnly?: true;
  /** Signed: checks the machine caller and names the credential's workspace (framework/signed.ts). */
  verifier?: SignedVerifier<V>;
  /** Signed: the teammate principal that the verified credential names, for the audit row. */
  actor?: (
    db: Database,
    located: Located,
  ) => Promise<QuillsActor["principalId"] | null>;
  /** Signed: the response to a delivery that was already processed. Nothing else runs. */
  replay?: z.input<NoInfer<R>>;
  /** Signed JSON: exposes the web result location; GET browser navigations receive it as a 303. */
  redirect?: SignedRedirect<P, Q, R>;
  /**
   * Public GET: the web page for a browser that opens the URL (a mail link). It gets a 303 there
   * before the handler runs; other clients get the JSON answer.
   */
  browserPage?: (input: { workspace: string; query: Output<Q> }) => string;
  /**
   * Public GET: optional Cache-Control header for non-personalized, non-token reads.
   */
  cacheControl?: string;
  /** Public GET: optional Vary header paired with cacheControl (e.g. "Accept-Language"). */
  vary?: string;
  /**
   * Public GET: a 302 to the URL returned for the handler's result, after the transaction (signing
   * may resolve provider credentials), privately cached for `maxAge` seconds. The result is never sent.
   */
  location?: (result: z.output<R>) => Promise<{ url: string; maxAge: number }>;
  /**
   * Teammate, app, signed, portal and widget: a read in its own scoped transaction, before `call`. It
   * must not write, except an AI budget reservation (assistant/budget.ts), which must commit before
   * the call. The handler then runs in a new scoped transaction with the call's result as `called`.
   * Portal and widget: `prepare` gets the caller and runs the route's read gates; the handler's
   * transaction resolves the caller again and answers 409 when it changed. Use it for work that must
   * hold no pooled connection, for example an upload verification (framework/files.ts).
   */
  prepare?: (
    input: QuillsRouteInput<P, Q, B> & { db: Database } & ([A] extends [
        "teammate" | "app",
      ]
        ? {
            actor: QuillsActor;
            loaded: L;
            actions: ReadonlySet<QuillsAction>;
          }
        : [A] extends ["signed"]
          ? { credential: V; located: Located }
          : { caller: QuillsCaller }),
  ) => Promise<H>;
  /** The provider or object-store call, with no database transaction open. Required with `prepare`. */
  call?: (prepared: H, input: QuillsRouteInput<P, Q, B>) => Promise<C>;
  /**
   * Teammate and app: undoes the call's effect outside the database when the handler's transaction
   * fails, for example deletes the API key that the call minted. The request still fails.
   */
  revert?: (called: C) => Promise<void>;
  /**
   * Teammate: answer an expected failure after committing a provider receipt or refresh status.
   * As for `event`, `raw` is the private handler result before the response schema parsed it.
   */
  failure?: (called: C, raw: unknown) => HTTPException | null | undefined;
  /** Default true. Widget help accepts no token or a valid one. Identity handoffs verify their own credentials. */
  signIn?: boolean | "if-present";
  /** Portal: create the caller's customer profile and principal when missing. */
  ensureCustomer?: boolean;
  /**
   * Non-teammate writes: attempts per client IP and workspace, counted even when the request fails.
   * `per: "caller"` also counts each signed-in portal account, so one account cannot spend the
   * limit from many addresses, and many accounts cannot spend it from one address.
   */
  rateLimit?: { limit: number; windowSeconds: number; per?: "caller" };
  /**
   * Portal, widget and public reads (RSS, XML) and signed reads (HTML): the handler returns the
   * document as a string (the response schema is a string), sent with this content type instead of
   * JSON. An HTML page gets the headers of `htmlHeaders`.
   */
  raw?: X;
  /**
   * HTML pages: the only inline scripts that the page may run. The CSP allows each one by the hash
   * computed here, once. A script that the page holds but does not declare does not run.
   */
  scripts?: readonly string[];
  /**
   * Public routes with a body: also read a text/plain body as JSON, so a browser can send it with
   * sendBeacon and no CORS preflight. Never on a portal or widget route: a simple cross-site request
   * must not carry a session. Other routes answer text/plain with 415. The body is at most 8 KiB (413).
   */
  textBody?: true;
  /**
   * Signed POST routes with a body: parse an `application/x-www-form-urlencoded` body via
   * `URLSearchParams` into a `Record<string, string>` after signature verification.
   */
  formBody?: true;
  method: M;
  /** Relative to /quills/{workspaceId}. */
  path: Path;
  operationId: string;
  summary: string;
  description?: string;
  /** Teammate: the checked Quills action. Other audiences: recorded for the ledger, not checked. */
  action: QuillsAction | readonly QuillsAction[];
  /**
   * Teammate: give the handler `actions`, every Quills action that the caller holds. Use it when the
   * declared action is the minimum and another person's record needs more. Without it, `actions` is empty.
   */
  callerActions?: true;
  /**
   * Teammate: Quills actions the caller must hold besides `action`, checked with it against the role
   * and the API-key scope. The contract grants them with `action` and denies each one alone.
   */
  alsoRequires?: readonly QuillsAction[];
  /** Teammate: opt-in item-scoped limited_collaborator grant ("read" | "comment"). */
  allowItemScoped?: "read" | "comment";
  /** Teammate GET only: optional audit event recorded on sensitive reads (e.g. exports, secret reads). */
  auditRead?: (
    input: QuillsRouteInput<P, Q, B>,
    result: z.output<R>,
    raw: unknown,
  ) => z.input<typeof changeSchema> | false;
  /** Extra Kaneo permissions, checked by route middleware. */
  native?: PermissionMap;
  /** Path parameters. The helper adds workspaceId. */
  params?: P;
  query?: Q;
  body?: B;
  /** Platform reads the handler needs. Runs after the permission checks, before the transaction. */
  load?: (input: QuillsRouteInput<P, Q, B> & { userId: string }) => Promise<L>;
  /** The persisted project to authorize. Runs after the permission checks. */
  project?: (input: QuillsRouteInput<P, Q, B>) => string | Promise<string>;
  response: R;
  responseDescription: string;
  /** Error descriptions. 401 and 403 are always declared. */
  errors?: E;
  /** Response keys that match the contract's forbidden names on purpose. */
  allowKeys?: string[];
  /**
   * Required for a mutation. `none` records why the route writes no outbox event. `raw` is the
   * handler's return value before the response schema parsed it: it can hold keys that the response
   * leaves out, for example a settings receipt for the audit row. Only `result` goes to the caller.
   */
  event?:
    | ((
        input: QuillsRouteInput<P, Q, B>,
        result: z.output<R>,
        raw: unknown,
      ) =>
        | z.input<typeof changeSchema>
        | z.input<typeof changeSchema>[]
        | false)
    | { none: string };
  handler: (
    // Teammate first: `any` (AnyQuillsRoute) resolves to the teammate shape.
    input: QuillsRouteInput<P, Q, B> &
      ([A] extends ["teammate" | "app"]
        ? {
            db: Database;
            actor: QuillsActor;
            loaded: L;
            actions: ReadonlySet<QuillsAction>;
            called: C;
          }
        : [A] extends ["signed"]
          ? {
              db: Database;
              credential: V;
              located: Located;
              called: C;
              request: RequestMeta;
            }
          : [A] extends ["internal"]
            ? {}
            : {
                db: Database;
                caller: QuillsCaller;
                called: C;
                request: RequestMeta;
                acceptLanguage: string | null;
              }),
  ) => Promise<z.input<R>>;
  /** Read-only shaping after commit, for example a visibility filter over public tables. */
  after?: (
    result: z.output<R>,
    input: QuillsRouteInput<P, Q, B> & { userId: string },
  ) => Promise<z.input<R>>;
};

export type AnyQuillsRoute = Omit<
  QuillsRouteDeclaration<
    any,
    any,
    any,
    any,
    any,
    any,
    any,
    any,
    any,
    any,
    any,
    any,
    any
  >,
  "handler"
> & {
  // Any audience's handler input; `db` stays typed for helpers that read it from here.
  handler: (
    input: QuillsRouteInput<any, any, any> & { db: Database } & Record<
        string,
        any
      >,
  ) => Promise<any>;
};

type QuillsRoute<
  M,
  Path extends string,
  P extends z.ZodObject,
  Q,
  B,
  R,
  E,
  A,
  X,
> = {
  method: M;
  path: MachinePath<A, Path>;
  operationId: string;
  tags: string[];
  summary: string;
  description?: string;
  middleware?: MiddlewareHandler[];
  request: {
    params: [A] extends ["signed" | "internal"]
      ? P
      : z.ZodObject<{ [K in Scope<A>]: z.ZodString } & P["shape"]>;
    query: Q;
    // Signed routes read and verify the raw body before parsing it, so no validator reads it first.
    body: [A] extends ["signed"]
      ? undefined
      : B extends z.ZodType
        ? { content: { "application/json": { schema: B } } }
        : undefined;
  };
  responses: {
    200: {
      description: string;
      content: {
        [K in X extends RawType ? X : "application/json"]: { schema: R };
      };
    };
  } & Record<
    // Non-teammate routes may also return 401 (sign-in), 403 (blocked) and 429 (rate limit).
    | ([A] extends ["teammate" | "app"]
        ? 401 | 403
        : [A] extends ["signed"]
          ? 400 | 401 | 404 | 413
          : [A] extends ["internal"]
            ? 401 | 404
            : 401 | 403 | 404 | 429)
    | keyof E,
    ReturnType<typeof errorResponse>
  >;
};

/**
 * The headers of an HTML page (a signed read with `raw: "text/html"`). The page runs only the
 * declared inline scripts, allowed by their SHA-256 hash, never one taken from the page itself, and
 * may call only its own origin. It is never cached, framed or named in a Referer.
 */
export function htmlHeaders(scripts: readonly string[] = []) {
  const hashes = scripts.map(
    (script) =>
      `'sha256-${createHash("sha256").update(script).digest("base64")}'`,
  );
  return {
    "content-type": "text/html; charset=utf-8",
    "content-security-policy": [
      "default-src 'none'",
      `script-src ${hashes.join(" ") || "'none'"}`,
      "connect-src 'self'",
      "base-uri 'none'",
      "form-action 'none'",
      "frame-ancestors 'none'",
    ].join("; "),
    "cache-control": "no-store",
    "referrer-policy": "no-referrer",
    "x-content-type-options": "nosniff",
  };
}

// Without a JSON content type, @hono/zod-openapi passes an optional body through as an unvalidated {}.
function emptyBody(schema: z.ZodType) {
  const result = schema.safeParse({});
  if (!result.success) throw validationError(result.error.issues, "json");
  return result.data;
}

/** A signed route's JSON body, read from the verified raw bytes. 400 when it does not match. */
function parseRawBody(schema: z.ZodType, raw: string) {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new HTTPException(400, { message: "Invalid JSON" });
  }
  const result = schema.safeParse(value);
  if (!result.success) throw validationError(result.error.issues, "json");
  return result.data;
}

/** A signed route's URL-encoded form body, read from the verified raw bytes. 400 when it does not match. */
function parseRawFormBody(schema: z.ZodType, raw: string) {
  const value: Record<string, string> = Object.fromEntries(
    new URLSearchParams(raw).entries(),
  );
  const result = schema.safeParse(value);
  if (!result.success) throw validationError(result.error.issues, "form");
  return result.data;
}

function isValidRawResponse(
  raw: RawType,
  audience: Audience,
  method: Method,
  response: z.ZodType,
) {
  if (!(response instanceof z.ZodString)) return false;
  if (raw === "text/html") return audience === "signed" && method === "get";
  if (raw === "application/xml" && audience === "signed")
    return method === "post";
  return (
    (audience === "portal" || audience === "widget" || audience === "public") &&
    method === "get"
  );
}

/**
 * A non-teammate route's body: the validated JSON body, an empty body's defaults, or the text/plain
 * body of a `textBody` route read as JSON. @hono/zod-openapi answers an undeclared type with 415.
 */
async function readBody(
  c: Context<any, string, any>,
  schema: z.ZodType,
  text?: boolean,
) {
  const type = c.req.header("content-type");
  if (!type) return emptyBody(schema);
  // The media-type gate lets only the declared JSON and text/plain types through.
  if (text && /^text\/plain\b/i.test(type))
    return parseRawBody(schema, await c.req.text());
  return c.req.valid("json");
}

/**
 * The `Idempotency-Key` header fills `idempotencyKey` when the body schema declares one and the
 * caller left it out (the REST convention); a key in the body wins. Non-idempotent routes ignore
 * the header (protecting `.strict()` schemas). On idempotent routes, an empty/whitespace or
 * invalid `Idempotency-Key` header fails loudly with 400 instead of silently dropping idempotency.
 */
function withIdempotencyHeader(
  c: Context<any, string, any>,
  schema: z.ZodType,
  body: unknown,
) {
  if (!(schema instanceof z.ZodObject) || !("idempotencyKey" in schema.shape))
    return body;
  const raw = c.req.header("idempotency-key");
  if (
    raw === undefined ||
    !body ||
    typeof body !== "object" ||
    (body as { idempotencyKey?: unknown }).idempotencyKey !== undefined
  )
    return body;
  const key = raw.trim();
  if (!key)
    throw validationError(
      [
        {
          code: "custom",
          path: ["idempotency-key"],
          message: "Idempotency-Key header cannot be empty",
        },
      ],
      "header",
    );
  const keyField = schema.shape.idempotencyKey as z.ZodType;
  const parsedKey = keyField.safeParse(key);
  if (!parsedKey.success) {
    throw validationError(
      parsedKey.error.issues.map((issue) => ({
        ...issue,
        path: ["idempotency-key", ...issue.path],
      })),
      "header",
    );
  }
  return { ...body, idempotencyKey: parsedKey.data };
}

const continueInWebResponse = {
  description: "Continue in the web app",
  headers: {
    Location: {
      description: "The web page",
      schema: { type: "string", format: "uri" },
    },
    "Cache-Control": {
      description: "The redirect is never cached",
      schema: { type: "string", enum: ["no-store"] },
    },
    "Referrer-Policy": {
      description: "This URL is not sent to the web app",
      schema: { type: "string", enum: ["no-referrer"] },
    },
  },
};

const continueInWeb = (c: Context<any, string, any>, location: string) => {
  const response = c.redirect(location, 303);
  response.headers.set("cache-control", "no-store");
  response.headers.set("referrer-policy", "no-referrer");
  return response;
};

/** Builds the route and its handler without registering them. Use defineQuillsRoute. */
export function buildQuillsRoute<
  M extends Method,
  Path extends string,
  R extends z.ZodType,
  P extends z.ZodObject = z.ZodObject<{}>,
  Q extends z.ZodObject | undefined = undefined,
  B extends z.ZodType | undefined = undefined,
  E extends Errors = {},
  L = undefined,
  A extends Audience = "teammate",
  V = unknown,
  H = undefined,
  C = undefined,
  X extends RawType | undefined = undefined,
>(d: QuillsRouteDeclaration<M, Path, P, Q, B, R, E, L, A, V, H, C, X>) {
  // A signed route always writes (at least its delivery receipt), even an OAuth redirect's GET.
  if (
    d.audience === "signed"
      ? !d.event
      : (d.method === "get") === Boolean(d.event)
  )
    throw new Error(
      `${d.operationId}: a mutation or a signed route declares an event or { none: reason }; a read declares no event`,
    );
  if (d.after && d.method !== "get")
    throw new Error(
      `${d.operationId}: only a read can shape its result after commit`,
    );
  if (d.params?.def.checks?.length)
    throw new Error(
      `${d.operationId}: path parameter refinements are not kept`,
    );
  type Route = QuillsRoute<M, Path, P, Q, B, R, E, A, X>;
  // The handler's input type depends on the audience; each branch below passes its own shape.
  const handle = d.handler as (input: object) => Promise<z.input<R>>;
  const prepare = d.prepare as ((input: object) => Promise<H>) | undefined;
  const audience: Audience = d.audience ?? "teammate";
  const customer = audience === "portal" || audience === "widget";
  // HTML only from a signed GET (htmlHeaders); XML also allowed on signed POST (e.g. TwiML).
  if (d.raw && !isValidRawResponse(d.raw, audience, d.method, d.response))
    throw new Error(
      `${d.operationId}: a raw response requires a string response: HTML on a signed GET, XML on a signed POST, or RSS/XML on a portal, widget or public GET`,
    );
  if (d.scripts && d.raw !== "text/html")
    throw new Error(`${d.operationId}: scripts are for an HTML page`);
  if (d.formBody && (audience !== "signed" || d.method !== "post" || !d.body))
    throw new Error(
      `${d.operationId}: formBody is for a signed POST route with a body`,
    );
  const ok = d.raw
    ? {
        description: d.responseDescription,
        content: { [d.raw]: { schema: d.response } },
      }
    : {
        ...jsonResponse(d.responseDescription, d.response),
        ...(d.redirect && {
          headers: {
            "X-Quills-Result-Location": {
              description: "The sanitized web result page for a browser bridge",
              schema: { type: "string", format: "uri" },
            },
          },
        }),
      };
  if (d.textBody && (audience !== "public" || !d.body))
    throw new Error(
      `${d.operationId}: textBody is for a public route with a body`,
    );
  if (Boolean(d.prepare) !== Boolean(d.call))
    throw new Error(`${d.operationId}: prepare and call come together`);
  // ensureCustomer would create the caller in the second transaction, so it never matches the first.
  if (
    d.prepare &&
    !(
      ["teammate", "app", "signed"].includes(audience) ||
      (customer && !d.ensureCustomer)
    )
  )
    throw new Error(
      `${d.operationId}: prepare and call are for teammate, app, signed, portal and widget routes, without ensureCustomer`,
    );
  // The handler's transaction is the only one that undoes the call; other audiences never run `revert`.
  if (d.revert && !(d.call && ["teammate", "app"].includes(audience)))
    throw new Error(
      `${d.operationId}: revert is for a teammate or app route with call`,
    );
  if ((audience === "app") !== Boolean(d.capability))
    throw new Error(
      `${d.operationId}: an app route, and only one, names its capability`,
    );
  if (d.sessionOnly && audience !== "teammate")
    throw new Error(`${d.operationId}: sessionOnly is for a teammate route`);
  if (d.actor && audience !== "signed")
    throw new Error(`${d.operationId}: only a signed route names its actor`);
  if ((audience === "signed") !== Boolean(d.verifier))
    throw new Error(
      `${d.operationId}: a signed route, and only one, names a verifier`,
    );
  if ((audience === "signed") !== (d.replay !== undefined))
    throw new Error(
      `${d.operationId}: a signed route, and only one, declares its replay response`,
    );
  if (d.redirect && (audience !== "signed" || d.raw !== undefined))
    throw new Error(
      `${d.operationId}: a browser redirect is for a JSON signed route`,
    );
  if (d.browserPage && (audience !== "public" || d.method !== "get"))
    throw new Error(`${d.operationId}: a browser page is for a public GET`);
  if (d.location && (audience !== "public" || d.method !== "get" || d.raw))
    throw new Error(`${d.operationId}: a redirect is for a public JSON GET`);
  if (
    (d.cacheControl || d.vary) &&
    (audience !== "public" || d.method !== "get" || d.location || d.browserPage)
  )
    throw new Error(
      `${d.operationId}: cacheControl and vary are only for public GET routes without redirects`,
    );
  if (audience === "signed" || audience === "internal") {
    if (
      d.native ||
      d.project ||
      d.load ||
      d.after ||
      d.callerActions ||
      d.signIn !== undefined ||
      d.ensureCustomer ||
      d.rateLimit
    )
      throw new Error(
        `${d.operationId}: signed and internal routes take none of the session or customer options`,
      );
    const signed = audience === "signed";
    if (!signed && (d.params || d.query || d.body))
      throw new Error(
        `${d.operationId}: an internal route takes no input from its caller`,
      );
    // The replay answer must satisfy the response contract too; a bad one fails at startup.
    if (signed) d.response.parse(d.replay);
    const route = createRoute({
      method: d.method,
      path: `/${audience}${d.path}`,
      operationId: d.operationId,
      tags: [routeTag(audience, d.path)],
      summary: d.summary,
      description: [
        d.description,
        signed &&
          d.body &&
          "The route checks the caller's credential (for example a signature over the raw body) before it parses the body.",
      ]
        .filter(Boolean)
        .join(" "),
      // The internal job waker is not part of the public API.
      hide: !signed,
      security: [],
      middleware: signed ? [boundedRequestBody(SIGNED_BODY_BYTES)] : [],
      // Signed routes read and verify the raw body before parsing it, so no validator reads it first.
      request: { params: d.params, query: d.query },
      responses: {
        200: ok,
        ...(d.redirect && d.method === "get" && { 303: continueInWebResponse }),
        401: errorResponse(signed ? "Invalid signature" : "Invalid token"),
        ...(signed &&
          d.body && {
            400: errorResponse("Invalid request body"),
            413: errorResponse("Request body is too large"),
          }),
        ...Object.fromEntries(
          Object.entries(d.errors ?? {}).map(([status, text]) => [
            status,
            errorResponse(text),
          ]),
        ),
        404: errorResponse(
          [
            d.errors?.[404],
            signed
              ? "Not configured, or no workspace owns the credential"
              : "Not configured",
          ]
            .filter(Boolean)
            .join("; "),
        ),
      },
    } as unknown as Route);
    if (!signed) {
      const handler = (async (
        c: Context<{ Variables: BaseVariables }, string, any>,
      ) => {
        const valid = internalTokenValid(c.req.raw.headers);
        if (valid === undefined)
          throw new HTTPException(404, { message: "Not found" });
        if (!valid) throw new HTTPException(401, { message: "Invalid token" });
        const result = d.response.parse(
          await handle({ params: {}, workspaceId: "" }),
        );
        return c.json(result, 200);
      }) as unknown as RouteHandler<typeof route, RouteEnv<A>>;
      return [route, handler] as const;
    }
    const verifier = d.verifier!;
    const rawHeaders =
      d.raw === "text/html"
        ? htmlHeaders(d.scripts)
        : d.raw
          ? {
              "content-type": `${d.raw}; charset=utf-8`,
              "x-content-type-options": "nosniff",
            }
          : undefined;
    const handler = (async (
      c: Context<{ Variables: BaseVariables }, string, any>,
    ) => {
      if (verifier.disabled?.())
        throw new HTTPException(404, { message: "Not found" });
      const request: SignedRequest = {
        url: c.req.url,
        raw: await c.req.text(),
        headers: c.req.raw.headers,
        params: d.params
          ? (c.req.valid("param") as Record<string, string>)
          : {},
        query: d.query ? (c.req.valid("query") as Record<string, string>) : {},
      };
      const navigation = Boolean(
        d.redirect &&
        d.method === "get" &&
        prefersBrowserNavigation(c.req.raw.headers),
      );
      const redirectInput = {
        params: request.params,
        query: d.query && request.query,
      } as SignedRedirectInput<P, Q>;
      const answer = (value: unknown) => {
        if (d.redirect) {
          const location = d.redirect.success(
            value as z.output<R>,
            redirectInput,
          );
          if (navigation) return continueInWeb(c, location);
          const response = c.json(value, 200);
          response.headers.set("x-quills-result-location", location);
          return response;
        }
        return rawHeaders
          ? c.body(value as string, 200, rawHeaders)
          : c.json(value, 200);
      };
      const failure = async (error: unknown) => {
        if (!d.redirect || !(error instanceof HTTPException) || !navigation)
          throw error;
        const location = d.redirect.failure(error.status, redirectInput);
        return continueInWeb(c, location);
      };
      let located: Located;
      try {
        located = await verifier.locate(request);
      } catch (error) {
        return failure(error);
      }
      let body: unknown;
      const open = <T>(
        work: (
          db: Database,
          input: QuillsRouteInput<P, Q, B>,
          credential: V,
        ) => Promise<T>,
      ) =>
        withQuillsSigned(located.scope, async (db, workspace) => {
          const credential = verifier.verify
            ? await verifier.verify(db, request, located)
            : (located.claims as V);
          // Parsed once, after the first signature check: a forged request never reaches the schema.
          if (d.body && body === undefined)
            body = d.formBody
              ? parseRawFormBody(d.body, request.raw)
              : parseRawBody(d.body, request.raw);
          const input = {
            params: request.params,
            query: d.query && request.query,
            body,
            workspaceId: workspace.id,
          } as QuillsRouteInput<P, Q, B>;
          return work(db, input, credential);
        }).catch((error) => {
          if (error instanceof QuillsWorkspaceUnavailable)
            // An integration ID is a selector: an unknown one looks like a bad signature.
            throw "integration" in located.scope
              ? unauthorized()
              : new HTTPException(404, { message: "Not found" });
          throw error;
        });
      const REPLAY = Symbol("replay");
      try {
        let called = undefined as C;
        if (prepare) {
          const first = await open(async (db, input, credential) =>
            (await deliverySeen(db, verifier.name, located.deliveryId))
              ? REPLAY
              : {
                  input,
                  prepared: await prepare({
                    ...input,
                    db,
                    credential,
                    located,
                  }),
                },
          );
          if (first === REPLAY) return answer(d.replay);
          called = await d.call!(first.prepared, first.input);
        }
        let wakeWorkspaceId: string | undefined;
        const result = await open(async (db, input, credential) => {
          if (!(await recordDelivery(db, verifier.name, located.deliveryId)))
            return REPLAY;
          const raw = await handle({
            ...input,
            db,
            credential,
            located,
            called,
            request: requestMeta(c.req.raw.headers),
          });
          const result = d.response.parse(raw) as z.output<R>;
          const change =
            typeof d.event === "function" && d.event(input, result, raw);
          // A machine caller is no teammate and no customer: the audit row records a system change,
          // unless the credential names a teammate (an OAuth redirect started by one).
          const principalId = d.actor ? await d.actor(db, located) : null;
          const changes = [change || []].flat();
          for (const one of changes)
            await recordQuillsChange(
              db,
              principalId ? { principalId, actorType: "user" } : null,
              one,
            );
          if (changes.length) wakeWorkspaceId = input.workspaceId;
          return result;
        });
        if (wakeWorkspaceId) wakeQuillsWorkspace(wakeWorkspaceId);
        return answer(result === REPLAY ? d.replay : result);
      } catch (error) {
        return failure(error);
      }
    }) as unknown as RouteHandler<typeof route, RouteEnv<A>>;
    return [route, handler] as const;
  }
  if (audience !== "teammate" && audience !== "app") {
    if (
      d.native ||
      d.project ||
      d.load ||
      d.after ||
      d.callerActions ||
      d.alsoRequires
    )
      throw new Error(
        `${d.operationId}: native, project, load, after, callerActions and alsoRequires are teammate-only`,
      );
    if (
      (d.ensureCustomer && audience !== "portal") ||
      (d.signIn !== undefined && audience === "public")
    )
      throw new Error(
        `${d.operationId}: ensureCustomer is portal-only and signIn does not apply to public routes`,
      );
    const signIn = audience !== "public" && d.signIn !== false;
    const errors: Errors = {
      ...d.errors,
      ...(d.prepare && {
        409: [d.errors?.[409], "The caller changed during the request; retry"]
          .filter(Boolean)
          .join("; "),
      }),
    };
    const route = createRoute({
      method: d.method,
      path: `/{workspace}${d.path}`,
      operationId: d.operationId,
      tags: [routeTag(audience, d.path)],
      summary: d.summary,
      description: d.description,
      // Portal callers use their Kaneo session; widget callers use a widget session Bearer token.
      security: [],
      ...(d.textBody && {
        middleware: [boundedRequestBody(TEXT_BODY_BYTES)],
      }),
      request: {
        params: z.object({
          workspace: z.string().min(1).max(200).openapi({
            description: "The workspace's ID or its slug.",
            example: "acme",
          }),
          ...d.params?.shape,
        }),
        query: d.query,
        body: d.body && {
          content: {
            "application/json": { schema: d.body },
            ...(d.textBody && {
              "text/plain": {
                schema: z.string().max(TEXT_BODY_BYTES).openapi({
                  description:
                    "The same JSON document as text/plain, as sendBeacon sends it",
                }),
              },
            }),
          },
        },
      },
      responses: {
        ...(d.location
          ? {
              302: {
                description: d.responseDescription,
                headers: {
                  Location: {
                    description: "The target URL",
                    schema: { type: "string", format: "uri" },
                  },
                  "Cache-Control": {
                    description:
                      "Private, until shortly before the target expires",
                    schema: { type: "string" },
                  },
                },
              },
            }
          : { 200: ok }),
        ...(d.browserPage && { 303: continueInWebResponse }),
        ...(signIn && {
          401: errorResponse(
            audience === "portal"
              ? "Sign-in required"
              : "Valid widget session required",
          ),
        }),
        ...(audience !== "public" && {
          403: errorResponse("This account is blocked"),
        }),
        ...(d.rateLimit && { 429: errorResponse("Too many attempts") }),
        ...(d.textBody && { 413: errorResponse("Request body is too large") }),
        ...Object.fromEntries(
          Object.entries(errors).map(([status, text]) => [
            status,
            errorResponse(text),
          ]),
        ),
        404: errorResponse(
          [d.errors?.[404], "Workspace not found or archived"]
            .filter(Boolean)
            .join("; "),
        ),
      },
    } as unknown as Route);
    const unavailable = (error: unknown): never => {
      if (error instanceof QuillsWorkspaceUnavailable)
        throw new HTTPException(404, { message: "Workspace not found" });
      throw error;
    };
    const handler = (async (
      c: Context<{ Variables: BaseVariables }, string, any>,
    ) => {
      const params = c.req.valid("param") as { workspace: string };
      const input = {
        params,
        query: d.query && c.req.valid("query"),
        body:
          d.body &&
          withIdempotencyHeader(
            c,
            d.body,
            await readBody(c, d.body, d.textBody),
          ),
      };
      if (d.browserPage && prefersBrowserNavigation(c.req.raw.headers))
        return continueInWeb(
          c,
          d.browserPage({
            workspace: params.workspace,
            query: input.query as Output<Q>,
          }),
        );
      if (d.rateLimit)
        await enforceRateLimit(c, params.workspace, d.operationId, d.rateLimit);
      const credentials = await readCredentials(c, audience, params.workspace);
      // Optional widget sessions allow an absent header, never a malformed or rejected one.
      const requireSession =
        audience === "widget" && d.signIn === "if-present"
          ? c.req.header("authorization") !== undefined
          : signIn;
      // The account bucket needs the session, so it is counted after the session read.
      if (d.rateLimit?.per === "caller" && credentials.account)
        await enforceRateLimit(
          c,
          params.workspace,
          d.operationId,
          d.rateLimit,
          credentials.account.id,
        );
      const enforceAudienceAccess = async (
        db: Database,
        caller: QuillsCaller,
      ) => {
        // Widget origin lock (#320): when the workspace configures allowedOrigins, reject other host origins.
        if (d.path.startsWith("/widget/")) {
          const [row] = await db
            .select({ widgetConfig: settings.widgetConfig })
            .from(settings)
            .limit(1);
          let stored: Record<string, unknown> = {};
          if (row?.widgetConfig) {
            try {
              const parsed = JSON.parse(row.widgetConfig);
              if (parsed && typeof parsed === "object")
                stored = parsed as Record<string, unknown>;
            } catch {
              // ignore invalid json
            }
          }
          const antiSpam = readWidgetAntiSpam(stored);
          const selfOrigin = resolveWidgetSelfOrigin(
            c.req.url,
            c.req.header("x-forwarded-proto"),
          );
          if (
            !isOriginAllowed(
              c.req.header("origin"),
              c.req.header("referer"),
              antiSpam.allowedOrigins,
              selfOrigin,
            )
          ) {
            throw new HTTPException(403, {
              message: "Origin is not allowed for this widget",
            });
          }
        }
        // A customer write from an address, CIDR, domain or visitor that the team blocked.
        if (d.method !== "get") {
          const clientIp = readClientIp(c.req.raw.headers);
          if (
            (await addressBlocked(db, clientIp)) ||
            (
              await isSpamBlocked(db, {
                ip: clientIp,
                principalId: caller.principalId,
              })
            ).blocked
          )
            throw new HTTPException(403, {
              message: "Requests from this address are blocked",
            });
        }
      };
      // `call` may wait on a provider or object storage, so it holds no pooled connection: `prepare`
      // reads with the caller first, and the handler's transaction must find the same caller again.
      let seen: { workspaceId: string; caller: QuillsCaller } | undefined;
      let called = undefined as C;
      if (prepare) {
        const first = await withQuillsAudience(
          { workspace: params.workspace, kaneoUserId: credentials.account?.id },
          async (db, workspace) => {
            const scoped = {
              ...input,
              workspaceId: workspace.id,
            } as QuillsRouteInput<P, Q, B>;
            const caller = await resolveCaller(db, audience, credentials, {
              signIn: requireSession,
              ensureCustomer: false,
            });
            await enforceAudienceAccess(db, caller);
            return {
              scoped,
              caller,
              prepared: await prepare({ ...scoped, db, caller }),
            };
          },
        ).catch(unavailable);
        seen = { workspaceId: first.scoped.workspaceId, caller: first.caller };
        called = await d.call!(first.prepared, first.scoped);
      }
      let wakeWorkspaceId: string | undefined;
      const result = await withQuillsAudience(
        {
          workspace: params.workspace,
          kaneoUserId: credentials.account?.id,
          lock: d.method !== "get",
        },
        async (db, workspace) => {
          const scoped = {
            ...input,
            workspaceId: workspace.id,
          } as QuillsRouteInput<P, Q, B>;
          const caller = await resolveCaller(db, audience, credentials, {
            signIn: requireSession,
            ensureCustomer: d.ensureCustomer === true,
          });
          await enforceAudienceAccess(db, caller);
          if (
            seen &&
            (seen.workspaceId !== workspace.id ||
              seen.caller.principalId !== caller.principalId ||
              seen.caller.customerId !== caller.customerId)
          )
            throw new HTTPException(409, {
              message: "The caller changed during the request; retry",
            });
          const raw = await handle({
            ...scoped,
            db,
            caller,
            called,
            acceptLanguage: c.req.header("accept-language") ?? null,
            request: requestMeta(c.req.raw.headers),
          });
          const result = d.response.parse(raw) as z.output<R>;
          const change =
            typeof d.event === "function" && d.event(scoped, result, raw);
          const changes = [change || []].flat();
          for (const one of changes)
            await recordQuillsChange(db, callerActor(caller), one);
          if (changes.length) wakeWorkspaceId = workspace.id;
          return result;
        },
      ).catch(unavailable);
      if (wakeWorkspaceId) wakeQuillsWorkspace(wakeWorkspaceId);
      if (d.location) {
        const target = await d.location(result);
        return c.body(null, 302, {
          Location: target.url,
          "Cache-Control": `private, max-age=${target.maxAge}`,
          "Referrer-Policy": "no-referrer",
          "X-Content-Type-Options": "nosniff",
        });
      }
      if (d.raw) {
        return c.body(result as string, 200, {
          "content-type": `${d.raw}; charset=utf-8`,
          ...(d.cacheControl && { "cache-control": d.cacheControl }),
          ...(d.vary && { vary: d.vary }),
        });
      }
      const response = c.json(result, 200);
      if (d.cacheControl) response.headers.set("cache-control", d.cacheControl);
      if (d.vary) response.headers.append("vary", d.vary);
      return response;
    }) as unknown as RouteHandler<typeof route, RouteEnv<A>>;
    return [route, handler] as const;
  }
  if (d.signIn !== undefined || d.ensureCustomer || d.rateLimit)
    throw new Error(
      `${d.operationId}: signIn, ensureCustomer and rateLimit are for non-teammate audiences`,
    );
  const app = audience === "app";
  const requestAuditContext = (
    c: Context<any, string, any>,
  ): ChangeRequestContext => ({
    ipAddress: readClientIp(c.req.raw.headers),
    userAgent: c.req.header("user-agent")?.slice(0, 256) ?? null,
  });
  // Key order matches the routes before the helper, so the OpenAPI document does not change.
  const route = createRoute({
    method: d.method,
    // App routes share one prefix, so a later CORS rule can name them.
    path: `/{workspaceId}${app ? "/apps" : ""}${d.path}`,
    operationId: d.operationId,
    tags: [routeTag(audience, d.path)],
    summary: d.summary,
    description: app
      ? [
          d.description,
          `Requires an API key with quills scopes that an active app of this workspace holds, with the ${d.capability} capability.`,
        ]
          .filter(Boolean)
          .join(" ")
      : d.description,
    middleware: [
      d.allowItemScoped
        ? workspaceAccess.fromParamAllowLimited("workspaceId")
        : workspaceAccess.fromParam("workspaceId"),
      ...(d.native ? [requireWorkspacePermission(d.native)] : []),
    ],
    request: {
      params: z.object({
        workspaceId: z.string().min(1).max(200).openapi({
          description:
            "ID of the workspace. The caller must be a member with the permission that the action needs.",
          example: "tz4a98xxat96iws9zmbrgj3a",
        }),
        ...d.params?.shape,
      }),
      query: d.query,
      body: d.body && { content: { "application/json": { schema: d.body } } },
    },
    responses: {
      200: jsonResponse(d.responseDescription, d.response),
      401: errorResponse("Authentication required"),
      403: errorResponse(
        app
          ? "Insufficient access: MISSING_PERMISSION, API_KEY_SCOPE, APP_NOT_BOUND or APP_SCOPE"
          : "Insufficient access",
      ),
      ...Object.fromEntries(
        Object.entries(d.errors ?? {}).map(([status, text]) => [
          status,
          errorResponse(text),
        ]),
      ),
    },
  } as unknown as Route);

  // Typed from the route, so `router.openapi` infers the exact path, input and output for the client.
  const handler = (async (c: Context<Env, string, any>) => {
    const isLimitedCollaborator = isLimitedCollaboratorMemberRole(
      c.get("workspaceMemberRole"),
    );
    const input = {
      params: c.req.valid("param"),
      query: d.query && c.req.valid("query"),
      body:
        d.body &&
        withIdempotencyHeader(
          c,
          d.body,
          c.req.header("content-type")
            ? c.req.valid("json")
            : emptyBody(d.body),
        ),
      workspaceId: c.get("workspaceId"),
      apiKeyScope:
        (c.get("apiKey") as { permissions?: PermissionMap | null } | undefined)
          ?.permissions ?? null,
      isLimitedCollaborator,
    } as QuillsRouteInput<P, Q, B>;
    const { load, project, callerActions } = d;
    let loaded = undefined as L;
    let actions: ReadonlySet<QuillsAction> = new Set();
    const access = {
      action: d.action,
      also: d.alsoRequires,
      allowItemScoped: d.allowItemScoped,
      readOnly: d.method === "get" && !d.auditRead,
      workspaceAccessChecked: true,
      onActions: callerActions
        ? (resolved: ReadonlySet<QuillsAction>) => {
            actions = resolved;
          }
        : undefined,
      // A function project ID runs after the permission checks, so `load` runs there too.
      projectId:
        (load || project) &&
        (async () => {
          if (load) loaded = await load({ ...input, userId: c.get("userId") });
          if (!project) return undefined;
          const projectId = await project(input);
          if (!projectId)
            throw new HTTPException(404, { message: "Project not found" });
          return projectId;
        }),
    };
    // An app route needs a scoped API key; a teammate route may come with any key or none.
    const keyId = app ? appKey(c.get("apiKey")) : c.get("apiKey")?.id;
    // The first statement of each scoped transaction, before `prepare` and its `call`. App routes:
    // the active app that holds the key and the capability (its ID). Teammate routes with a key:
    // refuse a key that an app holds, then a key on a session-only route.
    const gate = async (db: Database) => {
      if (app) return boundApp(db, keyId!, d.capability!);
      if (!keyId) return undefined;
      await confineKey(db, keyId);
      if (d.sessionOnly)
        throw new ApiError(403, {
          message: "A user session is required",
          code: "SESSION_REQUIRED",
        });
      return undefined;
    };
    // Read, release the connection, call the provider, then write in a new scoped transaction.
    // The second transaction checks the permissions again.
    let called = undefined as C;
    if (prepare) {
      const prepared = await withQuillsRequest(
        c,
        { ...access, readOnly: false },
        async (db, actor) => {
          await gate(db);
          return actorStorage.run(actor, () =>
            prepare({ ...input, db, actor, loaded, actions }),
          );
        },
      );
      called = await d.call!(prepared, input);
    }
    let teammateRecordedEvents = false;
    const reqCtx = requestAuditContext(c);
    const outcome = await withQuillsRequest(c, access, async (db, actor) => {
      const appId = await gate(db);
      const raw = await actorStorage.run(actor, () =>
        handle({
          ...input,
          db,
          actor,
          loaded,
          actions,
          called,
        }),
      );
      const result = d.response.parse(raw) as z.output<R>;
      const change =
        typeof d.event === "function"
          ? d.event(input, result, raw)
          : d.auditRead
            ? d.auditRead(input, result, raw)
            : false;
      const changes = [change || []].flat();
      // Every change that an app request records names the app.
      const attributed = appId
        ? changes.map((one) => ({
            ...one,
            payload: { ...one.payload, appId },
          }))
        : changes;
      if (attributed.length === 1)
        await recordQuillsChange(db, actor, attributed[0]!, reqCtx);
      else if (attributed.length)
        await recordQuillsChanges(db, actor, attributed, reqCtx);
      if (changes.length) teammateRecordedEvents = true;
      return { result, raw: d.failure ? raw : undefined };
    }).catch(async (error) => {
      // The call's effect outside the database must not outlive a failed handler transaction.
      await d
        .revert?.(called)
        .catch((cause) =>
          console.error(`${d.operationId}: revert failed`, cause),
        );
      throw error;
    });
    if (teammateRecordedEvents) wakeQuillsWorkspace(input.workspaceId);
    const { result, raw } = outcome;
    const failed = d.failure?.(called, raw);
    if (failed) throw failed;
    const body = d.after
      ? d.response.parse(
          await d.after(result, { ...input, userId: c.get("userId") }),
        )
      : result;
    return c.json(body, 200);
  }) as unknown as RouteHandler<typeof route, RouteEnv<A>>;
  return [route, handler] as const;
}

/** Declares one Quills route. Mount the result with `router.openapi(...defineQuillsRoute({ ... }))`. */
export const defineQuillsRoute: typeof buildQuillsRoute = (d) => {
  const built = buildQuillsRoute(d);
  registry.set(d as unknown as AnyQuillsRoute, built[1]);
  return built;
};
