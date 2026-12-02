import { asc, eq, or, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  nullableResponseTimestamp,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { principal } from "../../database/quills/schema/auth";
import {
  CONNECTOR_AUTH_MODES,
  CONNECTOR_STATUSES,
  CONNECTOR_TOOL_POLICIES,
  connectors,
  DEFAULT_CONNECTOR_TOOL_POLICIES,
} from "../../database/quills/schema/connectors";
import { someField } from "../feedback/schemas";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import {
  credentialText,
  openCredentials,
  sealCredentials,
} from "../framework/integration-config";
import {
  mintOAuthState,
  oauthState,
  type SignedVerifier,
} from "../framework/signed";
import { oauthFailureOutcome, oauthResultUrl } from "../framework/oauth-result";
import { slugify } from "../content/help-center/shared";
import { signedUrl } from "../integrations/oauth-providers";
import { uniqueConflict } from "../support/conversation-model";
import {
  catalog,
  discover,
  failureText,
  finishAuthorization,
  MAX_TOOLS,
  startAuthorization,
  type DiscoveredTool,
  type Failure,
  type Secrets,
} from "./connector-client";
import { toolCatalogue } from "./tools";

// Remote MCP connectors and the built-in tool catalogue. A settings manager adds, changes, refreshes
// and authorizes a connector. The URL is reached only through connector-client.ts, never inside a
// transaction: `prepare` reads, `call` reaches the server, the handler writes. Credentials are sealed
// with the instance key and never returned. The copilot calls connector tools (ROUTES.md).

const MAX_CONNECTORS = 100;
const params = z.object({
  connectorId: flexibleToTypeIdSchema("connector").openapi({
    description: "ID of the connector, as a TypeID or UUID",
    example: "connector_01m8rxfrbhfzr9r84wtdjjzmgm",
  }),
});
type ConnectorId = z.output<typeof params>["connectorId"];
const policy = z.enum(CONNECTOR_TOOL_POLICIES).openapi({
  description:
    "When the assistant may call the tool: `always` (runs without approval), `approval` (the call is proposed for a teammate to approve) or `never` (the tool is not offered)",
  example: "approval",
});
const assignments = z
  .object({
    agent: z.boolean().openapi({
      description:
        "Whether the customer agent may use the connector. It only gets read tools whose own policy is set to `always`.",
      example: false,
    }),
    copilot: z.boolean().openapi({
      description: "Whether the teammate copilot may use the connector",
      example: true,
    }),
  })
  .openapi({ description: "Which assistants may call the connector's tools" });
/** The default for each group, and the per-tool overrides (stored as a map by tool name). */
const policiesSchema = z
  .object({
    groupDefaults: z
      .object({
        read: policy.openapi({
          description:
            "Policy for read-only tools without their own policy. Defaults to `always`.",
          example: "always",
        }),
        write: policy.openapi({
          description:
            "Policy for other tools without their own policy. Defaults to `approval`.",
          example: "approval",
        }),
      })
      .openapi({ description: "The policy of each tool group" }),
    tools: z
      .array(
        z.object({
          name: z.string().min(1).max(128).openapi({
            description: "Tool name, as the MCP server lists it",
            example: "create_issue",
          }),
          policy,
        }),
      )
      .max(MAX_TOOLS)
      .openapi({
        description:
          "Per-tool policies that override the group default. Overrides for tools that the server no longer lists are dropped on the next refresh.",
      }),
  })
  .openapi({
    description: "Tool policies: group defaults and per-tool overrides",
  });

const connectorSchema = z.object({
  id: z.string().openapi({
    description: "ID of the connector",
    example: "connector_01m8rxfrbhfzr9r84wtdjjzmgm",
  }),
  name: z.string().openapi({
    description: "Display name, unique in the workspace ignoring case",
    example: "Linear",
  }),
  slug: z.string().openapi({
    description:
      "Tool namespace derived from the name, at most 20 characters. The assistant sees the connector's tools under this prefix.",
    example: "linear",
  }),
  url: z.string().openapi({
    description: "HTTPS URL of the remote MCP server",
    example: "https://mcp.example.com/mcp",
  }),
  authMode: z.enum(CONNECTOR_AUTH_MODES).openapi({
    description:
      "How the server authenticates requests: `none`, `bearer` (a stored bearer token) or `oauth` (OAuth tokens from the connector's authorization)",
    example: "oauth",
  }),
  status: z.enum(CONNECTOR_STATUSES).openapi({
    description:
      "`connected` when the last tool discovery succeeded; `error` when it failed, the URL changed, or authorization is needed (see `lastError`); `disabled` offers no tools. Only a `connected` connector that is `enabled` offers tools.",
    example: "connected",
  }),
  toolCount: z.number().openapi({
    description: "Number of tools stored from the last successful discovery",
    example: 12,
  }),
  lastError: z.string().nullable().openapi({
    description:
      "Fixed message for the last failure, such as `Authorization required`. The server's own error text is never stored. Null after a successful discovery.",
    example: null,
  }),
  updatedAt: nullableResponseTimestamp.openapi({
    description: "When the connector was last changed or refreshed",
    example: "2026-11-30T14:05:00.000Z",
  }),
});
const detailSchema = connectorSchema.extend({
  /** True when a credential is stored. The credential itself is never returned. */
  hasSecret: z.boolean().openapi({
    description:
      "Whether a credential (bearer token or OAuth tokens) is stored. The credential itself is never returned.",
    example: true,
  }),
  enabled: z.boolean().openapi({
    description:
      "Whether the connector is on. A disabled connector offers no tools.",
    example: true,
  }),
  assignments,
  toolPolicies: policiesSchema,
  tools: z
    .array(
      z.object({
        name: z.string().openapi({
          description: "Tool name, as the MCP server lists it",
          example: "create_issue",
        }),
        title: z.string().nullable().openapi({
          description:
            "Human-readable title from the server. Null when the server gives none.",
          example: "Create issue",
        }),
        description: z.string().nullable().openapi({
          description:
            "Description from the server. Null when the server gives none.",
          example: "Creates an issue in a team.",
        }),
        group: z.enum(["read", "write"]).openapi({
          description:
            "`read` when the server marks the tool read-only; `write` otherwise",
          example: "write",
        }),
        destructive: z.boolean().openapi({
          description: "Whether the server marks the tool as destructive",
          example: false,
        }),
        policy: policy.openapi({
          description:
            "The tool's effective policy: its own override, or else its group's default",
        }),
      }),
    )
    .openapi({
      description:
        "The tools from the last successful discovery, in the server's order",
    }),
  lastSyncedAt: nullableResponseTimestamp.openapi({
    description:
      "When the tools were last discovered successfully. Null: never.",
    example: "2026-11-30T14:05:00.000Z",
  }),
  lastCallAt: nullableResponseTimestamp.openapi({
    description:
      "When the assistant last called one of the tools. Null: never.",
    example: "2026-11-30T15:20:00.000Z",
  }),
  lastErrorAt: nullableResponseTimestamp.openapi({
    description:
      "When `lastError` was recorded. Null when there is no current error.",
    example: null,
  }),
  createdAt: responseTimestamp.openapi({
    description: "When the connector was added",
    example: "2026-11-02T09:30:00.000Z",
  }),
});
const detailColumns = {
  id: connectors.id,
  name: connectors.name,
  slug: connectors.slug,
  url: connectors.url,
  authMode: connectors.authMode,
  status: connectors.status,
  lastError: connectors.lastError,
  updatedAt: connectors.updatedAt,
  hasSecret: sql<boolean>`${connectors.secrets} IS NOT NULL`,
  enabled: connectors.enabled,
  assignments: connectors.assignments,
  toolPolicies: connectors.toolPolicies,
  tools: connectors.tools,
  lastSyncedAt: connectors.lastSyncedAt,
  lastCallAt: connectors.lastCallAt,
  lastErrorAt: connectors.lastErrorAt,
  createdAt: connectors.createdAt,
};
const selectDetail = (db: Database) =>
  db.select(detailColumns).from(connectors);
/** The client view: each tool's group and its effective policy. */
function view(row: Awaited<ReturnType<typeof selectDetail>>[number]) {
  const groupDefaults =
    row.toolPolicies?.groupDefaults ??
    DEFAULT_CONNECTOR_TOOL_POLICIES.groupDefaults;
  const overrides = row.toolPolicies?.tools ?? {};
  return {
    ...row,
    assignments: {
      agent: row.assignments?.agent === true,
      copilot: row.assignments?.copilot === true,
    },
    toolPolicies: {
      groupDefaults,
      tools: Object.entries(overrides).map(([name, policy]) => ({
        name,
        policy,
      })),
    },
    toolCount: row.tools.length,
    tools: row.tools.map((tool) => {
      const group = tool.annotations?.readOnlyHint === true ? "read" : "write";
      return {
        name: tool.name,
        title: tool.title ?? null,
        description: tool.description ?? null,
        group,
        destructive: tool.annotations?.destructiveHint === true,
        // Own keys only: a tool named `constructor` must not read Object.prototype.
        policy: Object.hasOwn(overrides, tool.name)
          ? overrides[tool.name]!
          : groupDefaults[group],
      } as const;
    }),
  };
}

const notFound = () =>
  new HTTPException(404, { message: "Connector not found" });
const duplicate = uniqueConflict(
  "Another connector already uses a similar name",
);
/** The tool namespace: at most 20 characters, as in the source. */
const slugOf = (name: string) => slugify(name, "connector").slice(0, 20);

/** 409 when the limit is reached or another connector has this name or slug (ignoring case). */
async function available(db: Database, name: string, slug: string) {
  if ((await db.$count(connectors)) >= MAX_CONNECTORS)
    throw new HTTPException(409, {
      message: `A workspace has at most ${MAX_CONNECTORS} connectors`,
    });
  const [taken] = await db
    .select({ id: connectors.id })
    .from(connectors)
    .where(
      or(
        sql`lower(${connectors.slug}) = ${slug}`,
        sql`lower(${connectors.name}) = lower(${name})`,
      ),
    )
    .limit(1);
  if (taken)
    throw new HTTPException(409, {
      message: "Another connector already uses a similar name",
    });
}

/** Sealed secrets, or null for none. 409 when the instance key is missing. */
const seal = (secrets: Secrets) =>
  Object.keys(secrets).length ? sealCredentials(secrets) : null;

/** What `call` needs, read in `prepare`. `sealed` lets the handler see whether the secrets changed. */
async function stored(db: Database, id: ConnectorId) {
  const [row] = await db
    .select({
      url: connectors.url,
      authMode: connectors.authMode,
      sealed: connectors.secrets,
    })
    .from(connectors)
    .where(eq(connectors.id, id));
  if (!row) throw notFound();
  // Secrets that this instance cannot read (an imported connector) count as none.
  const secrets = openCredentials(row.sealed) ?? {};
  return {
    ...row,
    target: {
      url: row.url,
      authMode: row.authMode,
      secrets,
      // The connector's signed callback, which its OAuth client registers.
      redirectUrl: signedUrl(`/oauth/connectors/${id}/callback`),
    },
  };
}

/**
 * Locks the connector for the write. 409 when its URL, auth mode or secrets changed since `prepare`:
 * a result for the old URL or old credentials must not overwrite the new ones.
 */
async function unchanged(
  db: Database,
  id: ConnectorId,
  seen: Awaited<ReturnType<typeof stored>>,
) {
  const [row] = await db
    .select({
      url: connectors.url,
      authMode: connectors.authMode,
      sealed: connectors.secrets,
      tools: connectors.tools,
      toolPolicies: connectors.toolPolicies,
    })
    .from(connectors)
    .where(eq(connectors.id, id))
    .for("update");
  if (!row) throw notFound();
  if (
    row.url !== seen.url ||
    row.authMode !== seen.authMode ||
    row.sealed !== seen.sealed
  )
    throw new HTTPException(409, {
      message: "The connector changed during the request. Try again.",
    });
  return row;
}

/** A failed step as the route's answer. The server's own text never reaches the caller. */
const failed = (failure: Failure) =>
  new HTTPException(failure === "unreachable" ? 502 : 400, {
    message: failureText[failure],
  });

/** The columns a discovery writes: the new catalogue, or the failure. */
function outcome(
  current: Pick<typeof connectors.$inferSelect, "tools" | "toolPolicies">,
  found: { tools?: DiscoveredTool[]; failure?: Failure },
) {
  const now = new Date();
  return found.tools
    ? {
        ...catalog(current.tools, found.tools, current.toolPolicies),
        status: "connected" as const,
        lastSyncedAt: now,
        lastError: null,
        lastErrorAt: null,
      }
    : {
        status: "error" as const,
        lastError: failureText[found.failure ?? "unreachable"],
        lastErrorAt: now,
        errorCount: sql`${connectors.errorCount} + 1`,
      };
}

const errors = {
  404: "No connector with this ID exists in the workspace",
  409: "The connector's URL, auth mode or credentials changed during the request, or the server has no NOTIFICATION_SECRET_ENCRYPTION_KEY to seal credentials",
};
const name = z.string().trim().min(1).max(80).openapi({
  description: "Display name, unique in the workspace ignoring case",
  example: "Linear",
});
const url = z
  .string()
  .trim()
  .min(1)
  .max(2000)
  .refine(
    (value) => URL.canParse(value) && new URL(value).protocol === "https:",
    "Enter an HTTPS MCP server URL",
  )
  .openapi({
    description: "HTTPS URL of the remote MCP server",
    example: "https://mcp.example.com/mcp",
  });
const bearerToken = z.string().min(1).max(4000).regex(credentialText).openapi({
  description:
    "Bearer token that the server expects. Write-only; stored encrypted.",
  example: "mcp-token-0123456789abcdef",
});

const listConnectors = defineQuillsRoute({
  method: "get",
  path: "/assistant/connectors",
  operationId: "listQuillsConnectors",
  summary: "List the assistant connectors",
  description:
    "Lists the workspace's remote MCP connectors, sorted by name, at most 100. Never returns credentials. An assistant calls the tools of a connector that is enabled, connected and assigned to it. Requires the `manage_settings` permission.",
  action: "manage_settings",
  response: z.object({
    items: z
      .array(connectorSchema)
      .openapi({ description: "The connectors, sorted by name" }),
  }),
  responseDescription: "The connectors, by name",
  handler: async ({ db }) => ({
    items: await db
      .select({
        id: connectors.id,
        name: connectors.name,
        slug: connectors.slug,
        url: connectors.url,
        authMode: connectors.authMode,
        status: connectors.status,
        toolCount: sql<number>`jsonb_array_length(${connectors.tools})::int`,
        lastError: connectors.lastError,
        updatedAt: connectors.updatedAt,
      })
      .from(connectors)
      .orderBy(asc(connectors.name))
      .limit(100),
  }),
});

const getConnector = defineQuillsRoute({
  method: "get",
  path: "/assistant/connectors/{connectorId}",
  operationId: "getQuillsConnector",
  summary: "Get an assistant connector",
  description:
    "Returns a connector with its tools, their effective policies and its assignments. Never returns credentials. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params,
  response: detailSchema,
  responseDescription: "The connector",
  allowKeys: ["hasSecret"],
  errors: { 404: "No connector with this ID exists in the workspace" },
  handler: async ({ db, params }) => {
    const [row] = await selectDetail(db).where(
      eq(connectors.id, params.connectorId),
    );
    if (!row) throw notFound();
    return view(row);
  },
});

const createConnector = defineQuillsRoute({
  method: "post",
  path: "/assistant/connectors",
  operationId: "createQuillsConnector",
  summary: "Add an assistant connector",
  description: `Adds a remote MCP connector: connects to the server, discovers its tools and stores them. With authMode oauth, or when a server without a bearer token asks for authorization, the connector is stored as an \`oauth\` connector with status error; call \`POST /assistant/connectors/{connectorId}/oauth\` next. Names are unique, ignoring case. A workspace has at most ${MAX_CONNECTORS} connectors. A bearer token is stored encrypted and never returned. Records an \`assistant_connector.created\` event. Requires the \`manage_settings\` permission.`,
  action: "manage_settings",
  body: z
    .object({
      name,
      url,
      authMode: z.enum(CONNECTOR_AUTH_MODES).default("none").openapi({
        description:
          "How the server authenticates requests: `none`, `bearer` (send `bearerToken`) or `oauth`. Defaults to `none`.",
        example: "bearer",
      }),
      bearerToken: bearerToken.optional().openapi({
        description:
          "Bearer token for the server. Required when `authMode` is `bearer` and not allowed otherwise. Stored encrypted and never returned.",
      }),
      assignments: assignments
        .default({ agent: false, copilot: true })
        .openapi({
          description:
            "Which assistants may call the connector's tools. Defaults to the copilot only.",
        }),
    })
    .refine(
      (body) => (body.authMode === "bearer") === Boolean(body.bearerToken),
      { message: "Send a bearer token with authMode bearer, and only then" },
    ),
  response: detailSchema,
  responseDescription: "The new connector",
  allowKeys: ["hasSecret"],
  errors: {
    400: "The URL points to an address that this workspace cannot reach (for example a private network), or the server refused the bearer token",
    409: "Another connector has a similar name, the workspace already has 100 connectors, or the server has no NOTIFICATION_SECRET_ENCRYPTION_KEY to seal the token",
    502: "The MCP server could not be reached, or it did not answer as an MCP server",
  },
  event: (_input, connector) => ({
    type: "assistant_connector.created",
    entityType: "assistant_connector",
    entityId: connector.id,
  }),
  prepare: async ({ db, body }) => {
    const slug = slugOf(body.name);
    await available(db, body.name, slug);
    const secrets: Secrets = body.bearerToken
      ? { bearerToken: body.bearerToken }
      : {};
    return { slug, secrets, sealed: seal(secrets) };
  },
  call: async (prepared, { body }) => {
    if (body.authMode === "oauth") return { ...prepared, tools: null };
    const found = await discover({
      url: body.url,
      authMode: body.authMode,
      secrets: prepared.secrets,
    });
    // A server without a bearer token that asks for authorization becomes an OAuth connector.
    if (found.failure === "unauthorized" && body.authMode === "none")
      return { ...prepared, tools: null };
    if (found.failure)
      throw found.failure === "unauthorized"
        ? new HTTPException(400, {
            message: "The MCP server refused the bearer token.",
          })
        : failed(found.failure);
    return { ...prepared, tools: found.tools! };
  },
  handler: async ({ db, actor, body, called }) => {
    await available(db, body.name, called.slug);
    const state = called.tools
      ? {
          ...catalog([], called.tools, null),
          authMode: body.authMode,
          status: "connected" as const,
          lastSyncedAt: new Date(),
        }
      : {
          authMode: "oauth" as const,
          status: "error" as const,
          lastError: failureText.unauthorized,
          lastErrorAt: new Date(),
        };
    const [row] = await db
      .insert(connectors)
      .values({
        name: body.name,
        slug: called.slug,
        url: body.url,
        secrets: called.sealed,
        assignments: body.assignments,
        createdByPrincipalId: actor.principalId,
        ...state,
      })
      .returning(detailColumns)
      .catch(duplicate);
    return view(row!);
  },
});

const updateConnector = defineQuillsRoute({
  method: "patch",
  path: "/assistant/connectors/{connectorId}",
  operationId: "updateQuillsConnector",
  summary: "Update an assistant connector",
  description:
    "Changes the fields that the request sends and keeps the others. Does not contact the server; call `POST /assistant/connectors/{connectorId}/refresh` after a change. A new URL removes the stored credentials, except a bearer token sent in the same request, and sets status error until the next refresh. A new name also changes the slug. Records an `assistant_connector.updated` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params,
  body: z
    .object({
      name: name.optional().openapi({
        description: "New display name; the slug follows it. Omit to keep it.",
      }),
      url: url.optional().openapi({
        description:
          "New MCP server URL. Removes the stored credentials and sets status error. Omit to keep it.",
      }),
      authMode: z.enum(CONNECTOR_AUTH_MODES).optional().openapi({
        description:
          "New auth mode: `none`, `bearer` or `oauth`. Omit to keep it.",
        example: "bearer",
      }),
      bearerToken: bearerToken.optional().openapi({
        description:
          "New bearer token, replacing the stored one. Stored encrypted and never returned. Omit to keep it.",
      }),
      clearBearerToken: z.boolean().optional().openapi({
        description:
          "true removes the stored bearer token. Other stored credentials stay.",
        example: false,
      }),
      assignments: assignments.optional().openapi({
        description: "New assistant assignments. Omit to keep them.",
      }),
      toolPolicies: policiesSchema.optional().openapi({
        description:
          "New tool policies, replacing the group defaults and every per-tool override. Omit to keep them.",
      }),
      enabled: z.boolean().optional().openapi({
        description:
          "false turns the connector off; true turns it back on. Omit to keep it.",
        example: true,
      }),
    })
    .refine(someField, { message: "Change at least one field" }),
  response: detailSchema,
  responseDescription: "The updated connector",
  allowKeys: ["hasSecret"],
  errors: {
    404: "No connector with this ID exists in the workspace",
    409: "Another connector has a similar name, or the server has no NOTIFICATION_SECRET_ENCRYPTION_KEY to seal the token",
  },
  event: ({ params }) => ({
    type: "assistant_connector.updated",
    entityType: "assistant_connector",
    entityId: params.connectorId,
  }),
  handler: async ({ db, params, body }) => {
    const [existing] = await db
      .select({ url: connectors.url, sealed: connectors.secrets })
      .from(connectors)
      .where(eq(connectors.id, params.connectorId))
      .for("update");
    if (!existing) throw notFound();
    const moved = body.url !== undefined && body.url !== existing.url;
    let secrets: string | null | undefined;
    if (moved || body.bearerToken || body.clearBearerToken) {
      // A token never goes to a URL that it was not given for.
      const next: Secrets = moved
        ? {}
        : { ...openCredentials(existing.sealed) };
      if (body.clearBearerToken) delete next.bearerToken;
      if (body.bearerToken) next.bearerToken = body.bearerToken;
      secrets = seal(next);
    }
    const [row] = await db
      .update(connectors)
      .set({
        name: body.name,
        // The unique indexes on the name and the slug answer 409 (duplicate).
        slug: body.name && slugOf(body.name),
        url: body.url,
        authMode: body.authMode,
        secrets,
        assignments: body.assignments,
        toolPolicies: body.toolPolicies && {
          groupDefaults: body.toolPolicies.groupDefaults,
          tools: Object.fromEntries(
            body.toolPolicies.tools.map((tool) => [tool.name, tool.policy]),
          ),
        },
        enabled: body.enabled,
        updatedAt: new Date(),
        ...(moved && {
          status: "error" as const,
          lastError: "The URL changed. Refresh the connector.",
          lastErrorAt: new Date(),
        }),
      })
      .where(eq(connectors.id, params.connectorId))
      .returning(detailColumns)
      .catch(duplicate);
    return view(row!);
  },
});

const refreshConnector = defineQuillsRoute({
  method: "post",
  path: "/assistant/connectors/{connectorId}/refresh",
  operationId: "refreshQuillsConnector",
  summary: "Refresh an assistant connector's tools",
  description:
    "Connects to the MCP server, discovers its tools and stores them, keeping per-tool policies for tools that still exist. A failure is stored as status error with a fixed message in `lastError`, and the request still succeeds. OAuth tokens refreshed during the call are kept. Records an `assistant_connector.refreshed` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params,
  response: detailSchema,
  responseDescription: "The connector after the refresh",
  allowKeys: ["hasSecret"],
  errors,
  event: ({ params }) => ({
    type: "assistant_connector.refreshed",
    entityType: "assistant_connector",
    entityId: params.connectorId,
  }),
  prepare: ({ db, params }) => stored(db, params.connectorId),
  call: async (prepared) => ({
    prepared,
    found: await discover(prepared.target),
  }),
  handler: async ({ db, params, called }) => {
    const { prepared, found } = called;
    const current = await unchanged(db, params.connectorId, prepared);
    // Tokens that a failed step dropped are not stored: a parallel refresh may hold the rotated ones.
    const changed =
      JSON.stringify(found.secrets) !==
        JSON.stringify(prepared.target.secrets) &&
      !(prepared.target.secrets.tokens && !found.secrets.tokens);
    const [row] = await db
      .update(connectors)
      .set({
        ...outcome(current, found),
        ...(changed && { secrets: seal(found.secrets) }),
        updatedAt: new Date(),
      })
      .where(eq(connectors.id, params.connectorId))
      .returning(detailColumns);
    return view(row!);
  },
});

/** The state names the connector as its provider type, so a state for one connector fails on another. */
const stateType = (id: string) => `connector:${id}`;
/** The integration callback's checks (framework/signed.ts), with the connector of the path as the type. */
const connectorState: SignedVerifier = {
  name: "connector-oauth-state",
  locate: (request) =>
    oauthState.locate({
      ...request,
      params: { type: stateType(request.params.connectorId ?? "") },
    }),
};

const startOAuth = defineQuillsRoute({
  method: "post",
  path: "/assistant/connectors/{connectorId}/oauth",
  operationId: "startQuillsConnectorOAuth",
  summary: "Start a connector's OAuth authorization",
  description:
    "Starts the OAuth authorization of an `oauth` connector: registers this server as a client with the MCP server's authorization server when needed and returns the authorization URL. Open it in the same browser session: the state expires after ten minutes, is bound to the caller, this workspace and the connector, and works once. Stored tokens stay until the callback replaces them. Records an `assistant_connector.updated` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params,
  response: z.object({
    authorizationUrl: z.string().openapi({
      description:
        "The authorization server's URL to open in the browser. It redirects back to the connector's OAuth callback.",
      example:
        "https://auth.example.com/authorize?response_type=code&client_id=abc123&state=xyz",
    }),
  }),
  responseDescription: "The authorization URL",
  errors: {
    400: "The server or authorization server address cannot be reached from this workspace, or the authorization server refused the request",
    404: "No connector with this ID exists in the workspace",
    409: "The connector's authMode is not `oauth`, the connector changed during the request, or the server has no NOTIFICATION_SECRET_ENCRYPTION_KEY to seal credentials",
    502: "The MCP server could not be reached, or it did not answer as an MCP server",
  },
  event: ({ params }) => ({
    type: "assistant_connector.updated",
    entityType: "assistant_connector",
    entityId: params.connectorId,
  }),
  prepare: async ({ db, params, actor }) => {
    const prepared = await stored(db, params.connectorId);
    if (prepared.authMode !== "oauth")
      throw new HTTPException(409, {
        message: "This connector does not use OAuth.",
      });
    const state = mintOAuthState({
      workspaceId: actor.workspaceId,
      userId: actor.userId,
      type: stateType(params.connectorId),
    });
    return { prepared, state };
  },
  call: async ({ prepared, state }) => {
    const started = await startAuthorization(prepared.target, state);
    if (!started.secrets) throw failed(started.failure);
    return { prepared, started };
  },
  handler: async ({ db, params, called }) => {
    await unchanged(db, params.connectorId, called.prepared);
    await db
      .update(connectors)
      .set({ secrets: seal(called.started.secrets), updatedAt: new Date() })
      .where(eq(connectors.id, params.connectorId));
    return { authorizationUrl: called.started.authorizationUrl };
  },
});

/** The teammate actor of a Kaneo account; it exists since the account joined the workspace. 403 otherwise. */
async function teammate(db: Database, userId: string) {
  const [row] = await db
    .select({ id: principal.id })
    .from(principal)
    .where(eq(principal.kaneoUserId, userId));
  if (!row)
    throw new HTTPException(403, { message: "Insufficient permission" });
  return row.id;
}

const completeOAuth = defineQuillsRoute({
  audience: "signed",
  verifier: connectorState,
  method: "get",
  path: "/oauth/connectors/{connectorId}/callback",
  operationId: "completeQuillsConnectorOAuth",
  summary: "Complete a connector's OAuth authorization",
  description:
    "Completes a connector's OAuth authorization. The authorization server redirects the browser here. The signed state must be unexpired, unused, for this connector and for the signed-in account, which must still hold the `manage_settings` permission in the state's workspace. Exchanges the code for tokens, stores them encrypted, then discovers the connector's tools. `connected` means that the authorization is complete; the connector's own status tells whether its tools were read. A second use of the same state answers `already_used` and changes nothing. A browser navigation is redirected to the web app's result page. Records an `assistant_connector.connected` event.",
  action: "manage_settings",
  params,
  query: z.object({
    state: z.string().min(1).max(2048).openapi({
      description:
        "Signed state from `POST /assistant/connectors/{connectorId}/oauth`, passed back by the authorization server",
      example: "eyJ3IjoiY29ubmVjdG9yIn0.c2lnbmF0dXJl",
    }),
    code: z.string().min(1).max(2048).optional().openapi({
      description:
        "Authorization code from the authorization server. Absent when access was not granted, which answers 400.",
      example: "SplxlOBeZQQYbYS6WxSbIA",
    }),
    error: z.string().max(200).optional().openapi({
      description:
        "OAuth error code from the authorization server, such as `access_denied`, when access was not granted",
      example: "access_denied",
    }),
  }),
  response: z.object({
    status: z.enum(["connected", "already_used"]).openapi({
      description:
        "`connected`: the authorization finished now; `already_used`: this state was already processed, and nothing changed",
      example: "connected",
    }),
    connector: detailSchema.nullable().openapi({
      description:
        "The connector after the authorization, without credentials. Null with `already_used`.",
    }),
  }),
  responseDescription: "The connector without its credentials",
  redirect: {
    success: (result) =>
      oauthResultUrl(result.status, result.connector?.name ?? "Connector"),
    failure: (status) =>
      oauthResultUrl(oauthFailureOutcome(status), "Connector"),
  },
  allowKeys: ["hasSecret"],
  errors: {
    400: "Access was not granted (no code), or the authorization server rejected the code",
    403: "The account that started the authorization is no longer a teammate of the workspace or no longer holds the `manage_settings` permission",
    404: "No connector with this ID exists in the workspace",
    409: "No authorization is in progress (the connector is not `oauth` or has no pending code verifier), or the connector changed during the request",
    502: "The authorization server could not be reached",
  },
  replay: { status: "already_used", connector: null },
  prepare: async ({ db, params, query }) => {
    if (!query.code)
      throw new HTTPException(400, { message: "Access was not granted." });
    const prepared = await stored(db, params.connectorId);
    if (prepared.authMode !== "oauth" || !prepared.target.secrets.codeVerifier)
      throw new HTTPException(409, {
        message: "No authorization is in progress. Start it again.",
      });
    return { prepared, code: query.code };
  },
  call: async ({ prepared, code }) => {
    const finished = await finishAuthorization(prepared.target, code);
    if (!finished.secrets) throw failed(finished.failure);
    return {
      prepared,
      found: await discover({
        ...prepared.target,
        secrets: finished.secrets,
      }),
    };
  },
  event: ({ params }) => ({
    type: "assistant_connector.connected",
    entityType: "assistant_connector",
    entityId: params.connectorId,
  }),
  // The audit row names the teammate who started the authorization.
  actor: (db, located) => teammate(db, located.claims?.userId ?? ""),
  handler: async ({ db, params, called }) => {
    const { prepared, found } = called;
    const current = await unchanged(db, params.connectorId, prepared);
    const [row] = await db
      .update(connectors)
      .set({
        ...outcome(current, found),
        secrets: seal(found.secrets),
        updatedAt: new Date(),
      })
      .where(eq(connectors.id, params.connectorId))
      .returning(detailColumns);
    return { status: "connected" as const, connector: view(row!) };
  },
});

const deleteConnector = defineQuillsRoute({
  method: "delete",
  path: "/assistant/connectors/{connectorId}",
  operationId: "deleteQuillsConnector",
  summary: "Delete an assistant connector",
  description:
    "Deletes a connector and its stored credentials; the assistants stop offering its tools. Records an `assistant_connector.deleted` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params,
  response: z.object({
    id: z.string().openapi({
      description: "ID of the deleted connector",
      example: "connector_01m8rxfrbhfzr9r84wtdjjzmgm",
    }),
  }),
  responseDescription: "The deleted connector's ID",
  errors: { 404: "No connector with this ID exists in the workspace" },
  event: ({ params }) => ({
    type: "assistant_connector.deleted",
    entityType: "assistant_connector",
    entityId: params.connectorId,
  }),
  handler: async ({ db, params }) => {
    const [row] = await db
      .delete(connectors)
      .where(eq(connectors.id, params.connectorId))
      .returning({ id: connectors.id });
    if (!row) throw notFound();
    return { id: row.id };
  },
});

const listTools = defineQuillsRoute({
  method: "get",
  path: "/assistant/tools",
  operationId: "listQuillsAssistantTools",
  summary: "List the assistant's built-in tools",
  description:
    "Lists the assistant's built-in tools. A read tool runs with the asking teammate's access. A write tool only proposes an action; it runs when a teammate holding the `requires` permission approves it. Requires the `manage_settings` permission.",
  action: "manage_settings",
  response: z.object({
    items: z
      .array(
        z.object({
          name: z.string().openapi({
            description: "Tool name, as the model calls it",
            example: "search_knowledge",
          }),
          kind: z.enum(["read", "write"]).openapi({
            description:
              "`read` runs directly with the teammate's access; `write` proposes an action for approval",
            example: "read",
          }),
          description: z.string().openapi({
            description: "What the tool does, as the model reads it",
            example:
              "Search the knowledge base for articles that answer a question.",
          }),
          requires: z.enum(["read", "create", "update"]).openapi({
            description:
              "Permission needed to run the tool, or for a write tool, to approve it",
            example: "read",
          }),
        }),
      )
      .openapi({ description: "The built-in assistant tools" }),
  }),
  responseDescription: "The built-in tools",
  handler: async () => ({ items: toolCatalogue }),
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listConnectors)
  .openapi(...deleteConnector)
  .openapi(...listTools)
  .openapi(...getConnector)
  .openapi(...createConnector)
  .openapi(...updateConnector)
  .openapi(...refreshConnector)
  .openapi(...startOAuth);

/** The signed OAuth callback, mounted from quills/public.ts. */
export const connectorOAuthCallback = apiRouter().openapi(...completeOAuth);
