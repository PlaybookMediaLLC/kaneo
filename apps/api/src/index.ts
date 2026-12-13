import "./instrument";
import { brandText } from "@kaneo/branding";
import { createHash } from "node:crypto";
import { dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { serve } from "@hono/node-server";
import { createNodeWebSocket } from "@hono/node-ws";
import { OpenAPIHono } from "@hono/zod-openapi";
import * as Sentry from "@sentry/node";
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { type Context, Hono } from "hono";
import { compress } from "hono/compress";
import { cors } from "hono/cors";
import { HTTPException } from "hono/http-exception";
import { startWebhookWorker } from "./admin/webhooks/start-webhook-worker";
import { runQuillsMigrations } from "./database/quills/migrate";
import { resolveDatabaseConfig } from "./database/resolve-database-url";
import desktop from "./desktop";
import type { QuillsTeammateRouters } from "./quills";
import type { QuillsPublicRouters } from "./quills/public";
import { customWidgetHostMiddleware } from "./utils/custom-widget-host";
import { drainPasswordResetDeliveries } from "./utils/password-reset-delivery";
import { auth } from "./auth";
import { forwardAuthRequest } from "./utils/forward-auth-request";
import { organizationRoutes } from "./auth-openapi";
import config from "./config";
import { getDatabase, getDatabasePool } from "./database";
import { apiErrorSchema } from "./errors/api-error-schema";
import { httpExceptionResponse } from "./errors/http-exception-response";
import { notFoundResponse } from "./errors/not-found-response";
import { withJsonRateLimit } from "./errors/rate-limit-response";
import { validationHook } from "./errors/validation-error";
import { prepareDatabaseStartup } from "./database/prepare-database-startup";
import { waitForDatabase } from "./database/wait-for-database";
import { stopActiveImports } from "./import/runs/stop-active-imports";
import { stopActiveRequestLeases } from "./database/with-request-lease";
import { isPendingLabelDeletionError } from "./label/is-pending-label-deletion-error";
import mcpRoutes, { mcpWellKnownRoutes } from "./mcp";
import { migrateColumns } from "./migrations/column-migration";
import { createRoute, z } from "./openapi";
import {
  referenceIntroduction,
  withReferenceNavigation,
} from "./openapi-reference";
import {
  loadConfiguredPlugins,
  PluginLoadError,
  startPluginEventBridge,
  stopPluginJobs,
} from "./plugin-host";
import { initializePlugins } from "./plugins";
import { migrateGitHubIntegration } from "./plugins/github/migration";
import { initializeScheduler, shutdownScheduler } from "./scheduler";
import { apiKeyRejection } from "./utils/api-key-rejection";
import { applyApiKeyHeaders } from "./utils/apply-api-key-headers";
import { clientIpMiddleware } from "./utils/client-ip";
import { runCustomOAuthCallback } from "./utils/custom-oauth-sign-in";
import { migrateApiKeyReferenceId } from "./utils/migrate-apikey-reference-id";
import { migrateNotificationPreferencesSchema } from "./utils/migrate-notification-preferences-schema";
import { migrateSessionColumn } from "./utils/migrate-session-column";
import { migrateWorkspaceUserEmail } from "./utils/migrate-workspace-user-email";
import { normalizeApiServerUrl } from "./utils/openapi-spec";
import { seedDefaultWorkspaceRoles } from "./utils/seed-default-workspace-roles";
import { drainSignInEmails } from "./utils/sign-in-email-tasks";
import { apiKeyResponseHeaders } from "./utils/rate-limit-headers";
import { readApiKeyCheck, verifyApiKey } from "./utils/verify-api-key";
import { initializeWebSocketAdapter, shutdownWebSocketAdapter } from "./ws";
import { MAX_WEBSOCKET_MESSAGE_BYTES } from "./ws/security";
import type { ApiEnvironment, AppEnvironment } from "./api-environment";
import { registerAuthenticatedRoutes } from "./authenticated-routes";
import { registerPublicAssetRoutes } from "./public-asset-routes";
import { registerPublicRoutes } from "./public-routes";
import { otelRequestMiddleware } from "./middleware/otel";
import { shutdownOtel } from "./otel";
import { recordApiErrorTelemetry } from "./otel-errors";
import { authenticatedApiMiddleware } from "./utils/authenticated-api-middleware";
import { registerWebSocketRoutes } from "./ws/routes";

export function createApp() {
  const app = new Hono<AppEnvironment>();
  app.use("*", clientIpMiddleware());
  app.use("*", otelRequestMiddleware());
  app.use(
    "*",
    customWidgetHostMiddleware((req) => app.fetch(req)),
  );

  app.onError((err, c) => {
    if (isPendingLabelDeletionError(err)) {
      return httpExceptionResponse(
        new HTTPException(409, {
          message:
            "This label is being deleted; finish its deletion before assigning it again",
        }),
      );
    }
    if (err instanceof HTTPException) {
      // expected errors (401/404/...) are not reported; real failures are
      if (err.status >= 500) {
        recordApiErrorTelemetry(err, {
          method: c.req.method,
          path: c.req.path,
          status: err.status,
          event: "api.unhandled_http_exception",
        });
        Sentry.captureException(err);
      }
      return httpExceptionResponse(err);
    }

    recordApiErrorTelemetry(err, {
      method: c.req.method,
      path: c.req.path,
      status: 500,
      event: "api.unhandled_error",
    });
    Sentry.captureException(err);
    return httpExceptionResponse(
      new HTTPException(500, { message: "Internal Server Error" }),
    );
  });

  app.notFound((c) => {
    const path = c.req.path;
    if (path === "/api" || path.startsWith("/api/")) {
      return notFoundResponse();
    }
    return c.text("404 Not Found", 404);
  });

  const nodeWs = createNodeWebSocket({ app });
  // node-ws exposes its ws server, but does not accept constructor options.
  // Set the receiver limit before any connection can upgrade, including
  // fragmented messages, before node-ws converts text buffers to strings.
  nodeWs.wss.options.maxPayload = MAX_WEBSOCKET_MESSAGE_BYTES;
  nodeWs.wss.options.perMessageDeflate = false;
  const { upgradeWebSocket, injectWebSocket } = nodeWs;
  const corsOriginSource = [
    process.env.CORS_ORIGINS,
    process.env.KANEO_CLIENT_URL,
  ].find((value) => value?.trim());
  const corsOrigins = corsOriginSource
    ?.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  const reflectUnconfiguredOrigins = process.env.NODE_ENV !== "production";

  if (!corsOrigins && !reflectUnconfiguredOrigins) {
    console.warn(
      brandText(
        "[cors] Neither CORS_ORIGINS nor KANEO_CLIENT_URL is set, so cross-origin requests are refused. Same-origin deployments (the bundled image) are unaffected; set KANEO_CLIENT_URL if the web app is served from another origin.",
      ),
    );
  }

  const sessionCors = cors({
    credentials: true,
    exposeHeaders: [
      "Retry-After",
      "X-RateLimit-Limit",
      "X-RateLimit-Remaining",
      "X-RateLimit-Reset",
    ],
    origin: (origin) => {
      // Reflecting an arbitrary origin alongside credentials lets any site
      // read authenticated responses, so it stays a development convenience.
      if (!corsOrigins) {
        return reflectUnconfiguredOrigins ? origin || "*" : null;
      }

      if (!origin) {
        return null;
      }

      return corsOrigins.includes(origin) ? origin : null;
    },
  });

  // Widget routes manage their own cookie-free, workspace-scoped CORS in quills/widget/host.ts.
  const WIDGET_PUBLIC_PATH =
    /^(?:\/api\/quills-public\/[^/]+\/widget(?:\/|$)|\/widget\/[A-Za-z0-9_-]+\.js$)/;
  app.use("*", async (c, next) => {
    if (WIDGET_PUBLIC_PATH.test(c.req.path)) return next();
    return sessionCors(c, next);
  });

  // Large boards return multi-MB JSON (board/task list responses embed
  // labels and external links per task); gzip cuts that by 85-95% since
  // JSON with repeated keys compresses extremely well.
  app.use(compress());

  const api = new OpenAPIHono<ApiEnvironment>({ defaultHook: validationHook });

  api.use("*", applyApiKeyHeaders);

  const apiKeyRateLimited = api.openAPIRegistry.registerComponent(
    "responses",
    "ApiKeyRateLimited",
    {
      description:
        "The API key exceeded its rate limit or usage quota. Wait the number of seconds in Retry-After before retrying. The X-RateLimit headers are sent only when the rate limit was hit.",
      headers: {
        "Retry-After": {
          description:
            "Seconds to wait before retrying. Omitted when an exhausted usage quota never refills.",
          schema: { type: "integer" },
        },
        "X-RateLimit-Limit": {
          description: "Requests the API key may make per window.",
          schema: { type: "integer" },
        },
        "X-RateLimit-Remaining": {
          description: "Requests left in the current window.",
          schema: { type: "integer" },
        },
        "X-RateLimit-Reset": {
          description: "Unix time in seconds when the current window resets.",
          schema: { type: "integer" },
        },
      },
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/ApiError" },
        },
      },
    },
  );

  const { publicProjectApi, invitationPublicApi, tangledWebhookApi } =
    registerPublicRoutes(api);

  api.use("/auth/*", async (c, next) => {
    const apiKeyHeader = c.req.header("x-api-key")?.trim();
    if (!apiKeyHeader) return next();
    const apiKeyResult = await verifyApiKey(apiKeyHeader, { consume: false });
    if (apiKeyResult?.status !== "valid") throw apiKeyRejection(apiKeyResult);
    await next();
    c.set(
      "apiKeyHeaders",
      await apiKeyResponseHeaders(
        await readApiKeyCheck(apiKeyHeader),
        c.res,
        new Date(),
      ),
    );
  });

  // Lets the sign-in refresh in auth.ts read the claims the provider sent.
  api.use("/auth/oauth2/callback/custom", (_c, next) =>
    runCustomOAuthCallback(next),
  );

  api.openapi(
    createRoute({
      method: "get",
      operationId: "getSession",
      path: "/auth/get-session",
      tags: ["Authentication"],
      summary: "Get session",
      description:
        "Get the current authenticated session, or null when the caller is not signed in. Served by Better Auth.",
      security: [],
      responses: {
        200: {
          description: "Current session details, or null when unauthenticated",
        },
        429: apiKeyRateLimited.ref,
      },
    }),
    forwardAuthRequest,
  );

  registerPublicAssetRoutes(api, apiKeyRateLimited.ref);

  const configApi = api.route("/config", config);
  // The route reads its own bearer token, so it is mounted before authenticateApiRequest.
  api.route("/desktop", desktop);

  api.openAPIRegistry.registerComponent("securitySchemes", "bearerAuth", {
    type: "http",
    scheme: "bearer",
    description: "API key or session token (Bearer)",
  });
  api.openAPIRegistry.register("ApiError", apiErrorSchema);
  organizationRoutes(api.openAPIRegistry);

  let cachedOpenApi: { body: string; etag: string } | undefined;
  const serveOpenApi = (c: Context, cached: { body: string; etag: string }) => {
    c.header("Cache-Control", "public, max-age=300");
    c.header("ETag", cached.etag);
    const inm = c.req.header("If-None-Match");
    if (
      inm &&
      inm.split(",").some((part) => {
        const trimmed = part.trim();
        return trimmed === "*" || trimmed.replace(/^W\//, "") === cached.etag;
      })
    ) {
      return c.body(null, 304);
    }
    c.header("Content-Type", "application/json; charset=utf-8");
    return c.body(cached.body, 200);
  };

  api.get("/openapi", (c) => {
    if (cachedOpenApi) return serveOpenApi(c, cachedOpenApi);
    const document = api.getOpenAPI31Document({
      openapi: "3.1.0",
      info: {
        title: brandText("Kaneo API"),
        version: "1.0.0",
        description: referenceIntroduction,
      },
      servers: [
        {
          url: normalizeApiServerUrl(
            process.env.KANEO_API_URL || brandText("https://cloud.kaneo.app"),
          ),
          description: brandText("Kaneo API Server"),
        },
      ],
      security: [{ bearerAuth: [] }],
    });

    // Every authenticated route sits behind the same app-wide
    // authenticateApiRequest middleware, so the shared 401 and 429 are injected
    // here rather than repeated on all ~120 route definitions. Routes that opt
    // out of auth declare `security: []` and are skipped.
    const httpMethods = [
      "get",
      "post",
      "put",
      "delete",
      "patch",
      "options",
      "head",
      "trace",
    ];
    const paths = (document.paths ?? {}) as Record<
      string,
      Record<
        string,
        { responses?: Record<string, unknown>; security?: unknown[] }
      >
    >;
    for (const operations of Object.values(paths)) {
      for (const [method, operation] of Object.entries(operations)) {
        if (!httpMethods.includes(method) || !operation.responses) continue;
        if (
          Array.isArray(operation.security) &&
          operation.security.length === 0
        ) {
          continue;
        }
        operation.responses["401"] ??= {
          description: "Missing or invalid credentials",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ApiError" },
            },
          },
        };
        operation.responses["429"] ??= apiKeyRateLimited.ref;
      }
    }

    const body = JSON.stringify(withReferenceNavigation(document));
    const etag = `"${createHash("sha256").update(body).digest("base64url").slice(0, 16)}"`;
    cachedOpenApi = { body, etag };
    return serveOpenApi(c, cachedOpenApi);
  });

  // Better Auth serves GET /auth/device as JSON. Browsers that open the API URL
  // directly expect a page, so redirect full document navigations to the web app.
  const authDeviceQuerySchema = z.object({
    user_code: z.string().optional().openapi({
      description: "The device authorization user code.",
    }),
    ui: z.enum(["1"]).optional().openapi({
      description:
        "Force a redirect to the web UI, for clients that do not send Sec-Fetch-* headers.",
    }),
  });

  api.openapi(
    createRoute({
      method: "get",
      operationId: "getDeviceAuthorizationPage",
      path: "/auth/device",
      tags: ["Authentication"],
      summary: "Device authorization page",
      description:
        "Better Auth serves this as JSON. A top-level browser navigation is redirected to the web app's device screen instead, so opening the URL by hand shows a page rather than a JSON blob.",
      security: [],
      request: { query: authDeviceQuerySchema },
      responses: {
        302: {
          description: "Redirects the browser to the web app device screen",
        },
        200: { description: "Device authorization payload from Better Auth" },
        429: apiKeyRateLimited.ref,
      },
    }),
    async (c) => {
      const { user_code: userCode, ui } = c.req.valid("query");
      const secFetchDest = c.req.header("Sec-Fetch-Dest");
      const forceUiRedirect = ui === "1";
      // Top-level browser tab / address bar (not `fetch()` / XHR from the SPA).
      // Optional `ui=1` forces redirect when Sec-Fetch-* headers are missing (e.g. some clients).
      if (forceUiRedirect || secFetchDest === "document") {
        const clientUrl = (
          process.env.KANEO_CLIENT_URL || "http://localhost:5173"
        ).replace(/\/$/, "");
        const deviceUrl = new URL(`${clientUrl}/device`);
        if (userCode) {
          deviceUrl.searchParams.set("user_code", userCode);
        }
        return c.redirect(deviceUrl.toString(), 302);
      }
      return withJsonRateLimit(await auth.handler(c.req.raw));
    },
  );

  api.on(
    ["POST", "GET", "PUT", "PATCH", "DELETE"],
    "/auth/*",
    forwardAuthRequest,
  );

  api.route("/", mcpRoutes);

  api.use("*", authenticatedApiMiddleware);

  const authenticatedRoutes = registerAuthenticatedRoutes(api);

  app.route(
    "/",
    mcpWellKnownRoutes(
      (process.env.KANEO_API_URL || "http://localhost:1337").replace(
        /\/api\/?$/,
        "",
      ),
    ),
  );

  registerWebSocketRoutes(api, upgradeWebSocket);

  app.route("/api", api);

  // Short script URL alias: GET /widget/:workspace.js -> /api/quills-public/:workspace/widget/sdk.js
  app.get("/widget/:workspaceScript", (c) => {
    const raw = c.req.param("workspaceScript");
    if (!/^[A-Za-z0-9_-]+\.js$/.test(raw)) return c.notFound();
    const workspace = raw.slice(0, -3);
    const url = new URL(c.req.url);
    url.pathname = `/api/quills-public/${encodeURIComponent(workspace)}/widget/sdk.js`;
    return app.fetch(
      new Request(url, { method: "GET", headers: c.req.raw.headers }),
    );
  });

  return {
    app,
    api,
    injectWebSocket,
    configApi,
    invitationPublicApi,
    publicProjectApi,
    tangledWebhookApi,
    ...authenticatedRoutes,
  };
}

export async function runDatabaseMigrations() {
  const currentDir = dirname(fileURLToPath(import.meta.url));

  await prepareDatabaseStartup({
    waitForDatabase: async () => {
      await waitForDatabase({
        query: async () => {
          await getDatabase().execute(sql`SELECT 1`);
        },
      });
    },
    runStartupMigrations: async () => {
      await migrateWorkspaceUserEmail();
      await migrateSessionColumn();

      console.log("🔄 Migrating database...");
      await migrate(getDatabase(), {
        migrationsFolder: `${currentDir}/../drizzle`,
      });
      console.log("✅ Database migrated successfully!");
    },
  });

  // After Drizzle migrations: apikey table must exist so we can align columns
  // with Better Auth (reference_id + nullable user_id).
  await migrateApiKeyReferenceId();

  await migrateNotificationPreferencesSchema();
  await migrateGitHubIntegration();
  await migrateColumns();
  await seedDefaultWorkspaceRoles();
  const quillsDatabase = resolveDatabaseConfig();
  await runQuillsMigrations(
    process.env.QUILLS_MIGRATION_DATABASE_URL ||
      quillsDatabase.connectionString,
    `${currentDir}/../drizzle/quills`,
    quillsDatabase.username || undefined,
  );
}

export async function runStartupTasks() {
  await runDatabaseMigrations();
  initializePlugins();
  await loadConfiguredPlugins();
  startPluginEventBridge();
  initializeScheduler();
  await initializeWebSocketAdapter();
}

export async function startServer(
  injectWebSocket: ReturnType<typeof createNodeWebSocket>["injectWebSocket"],
  port = 1337,
) {
  try {
    await runStartupTasks();
  } catch (error) {
    if (error instanceof PluginLoadError) {
      console.error(error.format());
    } else {
      console.error("❌ Database migration failed!", error);
    }
    process.exit(1);
  }

  let shuttingDown = false;

  const server = serve(
    {
      fetch: app.fetch,
      port,
    },
    () => {
      console.log(
        `⚡ API is running at ${process.env.KANEO_API_URL || "http://localhost:1337"}`,
      );
    },
  );

  injectWebSocket(server);
  const stopWebhookWorker = startWebhookWorker();

  const closeHttpServer = () =>
    new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, 10_000);
      timer.unref();
      server.close(() => {
        clearTimeout(timer);
        resolve();
      });
    });

  const gracefulShutdown = async (exitCode = 0) => {
    if (shuttingDown) return;
    shuttingDown = true;

    console.log("🛑 Shutting down gracefully...");
    const serverClosed = closeHttpServer();
    const requestLeasesStopped = stopActiveRequestLeases();
    shutdownScheduler();
    stopPluginJobs();
    await stopWebhookWorker();
    await shutdownWebSocketAdapter();
    const [, signInEmailsDrained, , requestLeasesReleased] = await Promise.all([
      drainPasswordResetDeliveries(),
      drainSignInEmails(),
      stopActiveImports(),
      requestLeasesStopped,
    ]);
    await serverClosed;
    let poolTimer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        getDatabasePool().end(),
        new Promise<void>((resolve) => {
          poolTimer = setTimeout(() => {
            console.warn(
              "Timed out waiting for PostgreSQL pool to close during shutdown",
            );
            resolve();
          }, 5_000);
          poolTimer.unref();
        }),
      ]);
    } catch (err) {
      console.error("Failed to close PostgreSQL pool cleanly:", err);
    } finally {
      if (poolTimer) clearTimeout(poolTimer);
    }
    if (!signInEmailsDrained) {
      console.warn("Timed out waiting for pending sign-in emails");
    }
    if (!requestLeasesReleased) {
      console.warn(
        "Request leases could not be released before shutdown; expiry will recover them",
      );
    }
    await Promise.allSettled([shutdownOtel(5_000), Sentry.flush(2_000)]);
    process.exit(exitCode);
  };

  process.on("SIGTERM", () => {
    void gracefulShutdown(0);
  });

  process.on("SIGINT", () => {
    void gracefulShutdown(0);
  });

  process.on("unhandledRejection", (reason) => {
    console.error("Unhandled promise rejection:", reason);
    Sentry.captureException(reason);
  });

  process.on("uncaughtException", (error) => {
    console.error("Uncaught exception:", error);
    Sentry.captureException(error);
    void Sentry.flush(2_000).finally(() => gracefulShutdown(1));
  });
}

const { app, injectWebSocket } = createApp();

const entrypoint = process.argv[1];
const isMainModule =
  entrypoint !== undefined &&
  entrypoint !== "" &&
  import.meta.url === pathToFileURL(entrypoint).href;

if (isMainModule && process.argv.includes("--migrate")) {
  // Deploys run the migrations as their own step before the new server starts, so a slow
  // migration does not fail the health check. The server still migrates on startup for
  // installs that do not run this step.
  runDatabaseMigrations().then(
    () => process.exit(0),
    (error) => {
      console.error("❌ Database migration failed!", error);
      process.exit(1);
    },
  );
} else if (isMainModule) {
  void startServer(injectWebSocket, Number(process.env.KANEO_API_PORT) || 1337);
}

type ClientRoutes = Omit<
  ReturnType<typeof createApp>,
  "app" | "api" | "injectWebSocket"
>;

export type AppType = ClientRoutes[keyof ClientRoutes];

export type { QuillsTeammateRouters, QuillsPublicRouters };

export default app;

export type { ProjectBroadcastMessage } from "./ws/broadcast-adapter";
