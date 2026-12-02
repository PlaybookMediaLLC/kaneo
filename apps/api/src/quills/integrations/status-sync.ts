import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { channelAccounts } from "../../database/quills/schema/channel-accounts";
import { integrations } from "../../database/quills/schema/integrations";
import { postStatuses } from "../../database/quills/schema/statuses";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import {
  openCredentials,
  ProviderCallError,
  providerJson,
  sealCredentials,
} from "../framework/integration-config";
import { newSigningSecret } from "../framework/webhook-config";
import { integrationParams } from "./connect";
import { appCredentials, keepRefreshed } from "./oauth";
import {
  failureOf,
  githubRepo,
  signedUrl,
  tokenFields,
} from "./oauth-providers";
import { freshSecrets, oauthProvider, validTarget } from "./providers";

// Status sync (P6 rows moved here): an issue that closes or reopens in GitHub or GitLab changes the
// linked post's status through the teammate's mappings. Enabling registers a webhook in the provider
// with a fresh secret that never leaves the server; the signed route integrations/inbound.ts checks it.

type IntegrationId = z.output<typeof integrationParams>["integrationId"];
type StatusSync = {
  target: string;
  hookId: string | null;
  /** `uncertain`: the provider did not answer the registration; it may have created the webhook. */
  state: "active" | "uncertain";
};
const statusSyncView = z
  .object({
    enabled: z.boolean().openapi({
      description: "True when status sync is on for this connection.",
    }),
    target: z.string().nullable().openapi({
      description:
        "Repository or project whose issue events are synced: a GitHub repository as `owner:repo`, or a GitLab project ID. Null when status sync is off.",
      example: "acme:roadmap",
    }),
    state: z.enum(["active", "uncertain"]).nullable().openapi({
      description:
        "`active`: the provider confirmed the webhook. `uncertain`: the provider did not answer the registration and may have created the webhook; check its webhook list before enabling again. Null when status sync is off.",
      example: "active",
    }),
    webhookUrl: z.string().openapi({
      description:
        "This instance's signed webhook URL for the connection, which the provider calls with issue events.",
      example:
        "https://api.example.com/api/quills-public/signed/integrations/github/integration_01m8rxs5z7e8mtfnhk1f9zhgnz/webhook",
    }),
  })
  .openapi("QuillsStatusSync", {
    description:
      "An integration's status sync state and its mappings from provider issue statuses to post statuses",
  });
const target = z
  .string()
  .regex(/^[A-Za-z0-9_.:-]{1,100}$/)
  .openapi({
    description:
      "Repository or project to sync, from the destinations list: a GitHub repository as `owner:repo`, or a GitLab project ID.",
    example: "acme:roadmap",
  });
const mappingList = z
  .array(
    z.object({
      externalStatus: z.string().openapi({
        description:
          "Issue status as the provider reports it: `Open` or `Closed` for GitHub, `opened` or `closed` for GitLab.",
        example: "Closed",
      }),
      statusId: z.string().nullable().openapi({
        description:
          "Post status that linked posts move to when an issue reaches this status. Null: the status is ignored.",
        example: "post_status_01m8rxs5z8e8mtfnjpm7daknbw",
      }),
    }),
  )
  .openapi({
    description:
      "Saved status mappings. External statuses without one are ignored.",
  });
const listOf = (mappings: unknown) =>
  Object.entries((mappings ?? {}) as Record<string, string | null>).map(
    ([externalStatus, statusId]) => ({ externalStatus, statusId }),
  );
const errors = {
  403: "The caller lacks the manage_settings permission, or the API key lacks its scope",
  404: "No active integration with this ID",
  409: "The provider has no status sync (only GitHub and GitLab do), or the integration must be reconnected",
  502: "The provider could not be reached",
} as const;

const webhookUrl = (type: string, id: string) =>
  signedUrl(`/integrations/${type}/${id}/webhook`);
const syncOf = (config: Record<string, unknown>) =>
  (config.statusSync ?? null) as StatusSync | null;
const view = (type: string, id: string, config: Record<string, unknown>) => {
  const sync = syncOf(config);
  return {
    enabled: Boolean(sync),
    target: sync?.target ?? null,
    state: sync?.state ?? null,
    webhookUrl: webhookUrl(type, id),
  };
};

/** A live connection whose provider reports issue statuses. 404 or 409 otherwise. A write locks the row. */
async function syncable(db: Database, id: IntegrationId, lock = true) {
  const query = db
    .select({
      id: integrations.id,
      type: integrations.integrationType,
      config: integrations.config,
      secrets: integrations.secrets,
      connectedAt: integrations.connectedAt,
    })
    .from(integrations)
    .where(and(eq(integrations.id, id), eq(integrations.status, "active")));
  const [row] = lock ? await query.for("update") : await query;
  if (!row) throw new HTTPException(404, { message: "Integration not found" });
  const provider = oauthProvider(row.type);
  if (!provider?.statuses.length)
    throw new HTTPException(409, {
      message: "This integration has no status sync.",
    });
  return { row, provider, config: row.config as Record<string, unknown> };
}

const getStatusSync = defineQuillsRoute({
  method: "get",
  path: "/integrations/{integrationId}/status-sync",
  operationId: "getQuillsStatusSync",
  summary: "Get an integration's status sync, external statuses and mappings",
  description:
    "Returns whether status sync is on, the issue statuses that the provider reports, and the saved mappings from those statuses to post statuses. Only for GitHub and GitLab connections. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params: integrationParams,
  response: z.object({
    statusSync: statusSyncView,
    externalStatuses: z.array(z.string()).openapi({
      description:
        "Issue statuses that the provider's webhooks report, to use as mapping keys.",
      example: ["Open", "Closed"],
    }),
    mappings: mappingList,
  }),
  responseDescription: "Status sync settings",
  errors,
  handler: async ({ db, params }) => {
    const { row, provider, config } = await syncable(
      db,
      params.integrationId,
      false,
    );
    return {
      statusSync: view(row.type, row.id, config),
      externalStatuses: [...provider.statuses],
      mappings: listOf(config.statusMappings),
    };
  },
});

/**
 * Registers the webhook. A provider that did not answer, or answered 5xx, may have created it:
 * recorded as uncertain and never registered again automatically.
 */
async function register(
  type: string,
  token: string,
  repo: string,
  url: string,
  secret: string,
): Promise<{ hookId: string | null; state: StatusSync["state"] }> {
  try {
    const hook = (
      type === "github"
        ? await providerJson(
            `https://api.github.com/repos/${githubRepo(repo)}/hooks`,
            {
              method: "POST",
              headers: {
                authorization: `Bearer ${token}`,
                accept: "application/vnd.github+json",
                "content-type": "application/json",
                "user-agent": "Quills",
              },
              body: JSON.stringify({
                name: "web",
                active: true,
                events: ["issues"],
                config: {
                  url,
                  content_type: "json",
                  secret,
                  insecure_ssl: "0",
                },
              }),
            },
          )
        : await providerJson(
            `https://gitlab.com/api/v4/projects/${encodeURIComponent(repo)}/hooks`,
            {
              method: "POST",
              headers: {
                authorization: `Bearer ${token}`,
                "content-type": "application/json",
              },
              body: JSON.stringify({
                url,
                token: secret,
                issues_events: true,
                push_events: false,
                enable_ssl_verification: true,
              }),
            },
          )
    ) as { id?: unknown } | null;
    return {
      hookId: hook?.id === undefined ? null : String(hook.id),
      state: "active",
    };
  } catch (error) {
    if (
      error instanceof ProviderCallError &&
      (error.status === null || error.status >= 500)
    )
      return { hookId: null, state: "uncertain" };
    if (error instanceof ProviderCallError && error.status === 422)
      throw new HTTPException(409, {
        message:
          "The provider already has this webhook. Remove it there, then enable status sync again.",
      });
    throw error;
  }
}

const enableStatusSync = defineQuillsRoute({
  method: "post",
  path: "/integrations/{integrationId}/status-sync",
  operationId: "enableQuillsStatusSync",
  summary: "Enable status sync for a repository or project",
  description:
    "Registers an issues webhook in the provider for `target`, with a new secret that is never returned, and turns status sync on: a closed or reopened issue then moves each linked post to the mapped status. A provider that does not answer leaves the state `uncertain`: check its webhook list before enabling again. A webhook that already exists in the provider gives 409. Turns the GitHub inbox off; turn it on again afterwards. Calls the provider with no database transaction open. Records an `integration.status_sync_enabled` event when something changed. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params: integrationParams,
  body: z.object({ target }),
  response: z.object({
    statusSync: statusSyncView,
    changed: z.boolean().openapi({
      description:
        "True when status sync was turned on. A failed registration answers with an error instead.",
    }),
  }),
  responseDescription: "The status sync",
  errors: {
    ...errors,
    409: "The provider has no status sync, the integration must be reconnected or changed during the request, or the provider already has this webhook",
  },
  event: ({ params }, result) =>
    result.changed && {
      type: "integration.status_sync_enabled",
      entityType: "integration",
      entityId: params.integrationId,
    },
  prepare: async ({ db, params, body }) => {
    const { row } = await syncable(db, params.integrationId, false);
    if (!validTarget(row.type, body.target))
      throw new HTTPException(400, {
        message: "Use a repository or project from the destinations list.",
      });
    const secrets = openCredentials(row.secrets);
    if (!secrets?.accessToken)
      throw new HTTPException(409, {
        message: "The saved credentials cannot be read. Reconnect.",
      });
    return {
      type: row.type,
      id: row.id,
      connectedAt: row.connectedAt?.toISOString() ?? null,
      secrets,
      creds: (await appCredentials(db, row.type)) ?? {},
      secret: newSigningSecret().secret,
    };
  },
  call: async (prepared, { body }) => {
    let refreshed: Record<string, string> | null = null;
    try {
      const fresh = await freshSecrets(
        prepared.type,
        prepared.secrets,
        prepared.creds,
      );
      refreshed = fresh.refreshed;
      const hook = await register(
        prepared.type,
        fresh.secrets.accessToken ?? "",
        body.target,
        webhookUrl(prepared.type, prepared.id),
        prepared.secret,
      );
      return { hook, refreshed, failure: null, prepared };
    } catch (error) {
      // A refreshed token is kept even though the registration failed (GitLab rotates it).
      return { hook: null, refreshed, failure: failureOf(error), prepared };
    }
  },
  failure: (called) => called.failure,
  handler: async ({ db, params, body, called }) => {
    const connection = {
      id: params.integrationId,
      connectedAt: called.prepared.connectedAt,
    };
    if (!called.hook) {
      await keepRefreshed(db, connection, called.refreshed);
      const { row, config } = await syncable(db, params.integrationId, false);
      return { statusSync: view(row.type, row.id, config), changed: false };
    }
    const { row, config } = await syncable(db, params.integrationId);
    // A reconnect during the call started a new installation: its secrets are not ours to change.
    if ((row.connectedAt?.toISOString() ?? null) !== connection.connectedAt)
      throw new HTTPException(409, {
        message: "The integration changed. Enable status sync again.",
      });
    const statusSync: StatusSync = {
      target: body.target,
      hookId: called.hook.hookId,
      state: called.hook.state,
    };
    const next = { ...config, statusSync };
    // Merge into the stored secrets: a token refreshed elsewhere during the call stays.
    await db
      .update(integrations)
      .set({
        secrets: sealCredentials({
          ...openCredentials(row.secrets),
          ...(called.refreshed && tokenFields(called.refreshed)),
          webhookSecret: called.prepared.secret,
        }),
        config: next,
        updatedAt: new Date(),
      })
      .where(eq(integrations.id, row.id));
    await inboxOff(db, row.id);
    return { statusSync: view(row.type, row.id, next), changed: true };
  },
});

/**
 * The GitHub inbox (support/github-inbox.ts) adds issue_comment to the status-sync webhook. A new
 * webhook has issues only, and a removed one sends nothing: the inbox turns off, and a teammate turns
 * it on again.
 */
async function inboxOff(db: Database, integrationId: string) {
  await db
    .update(channelAccounts)
    .set({ deletedAt: new Date(), updatedAt: new Date() })
    .where(
      and(
        eq(channelAccounts.channel, "github"),
        eq(channelAccounts.role, "connection"),
        isNull(channelAccounts.deletedAt),
        sql`${channelAccounts.config} ->> 'integrationId' = ${integrationId}`,
      ),
    );
}

const disableStatusSync = defineQuillsRoute({
  method: "delete",
  path: "/integrations/{integrationId}/status-sync",
  operationId: "disableQuillsStatusSync",
  summary: "Disable status sync",
  description:
    "Removes the webhook secret, so the inbound route rejects later deliveries. Nothing is sent to the provider: remove the webhook there too. The GitHub inbox uses this webhook, so it turns off too. Status mappings stay. Disabling when status sync is already off changes nothing. Records an `integration.status_sync_disabled` event when something changed. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params: integrationParams,
  response: z.object({
    statusSync: statusSyncView,
    changed: z.boolean().openapi({
      description:
        "True when status sync was turned off; false when it was already off.",
    }),
  }),
  responseDescription: "The status sync",
  errors,
  event: ({ params }, result) =>
    result.changed && {
      type: "integration.status_sync_disabled",
      entityType: "integration",
      entityId: params.integrationId,
    },
  handler: async ({ db, params }) => {
    const { row, config } = await syncable(db, params.integrationId);
    if (!syncOf(config))
      return { statusSync: view(row.type, row.id, config), changed: false };
    const { webhookSecret: _removed, ...secrets } =
      openCredentials(row.secrets) ?? {};
    const { statusSync: _off, ...next } = config;
    await db
      .update(integrations)
      .set({
        secrets: sealCredentials(secrets),
        config: next,
        updatedAt: new Date(),
      })
      .where(eq(integrations.id, row.id));
    await inboxOff(db, row.id);
    return { statusSync: view(row.type, row.id, next), changed: true };
  },
});

const setMappings = defineQuillsRoute({
  method: "put",
  path: "/integrations/{integrationId}/status-mappings",
  operationId: "updateQuillsStatusMappings",
  summary: "Map external statuses to post statuses",
  description:
    "Replaces every status mapping of the connection. Keys are the provider's statuses (see getQuillsStatusSync); an unknown key gives 400. Null ignores that status. Each status ID must be a post status of this workspace (404 otherwise). Takes effect for later issue events; existing posts do not change. Records an `integration.status_mappings_updated` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params: integrationParams,
  body: z.object({
    mappings: z
      .record(
        z.string().max(64),
        flexibleToTypeIdSchema("post_status").nullable(),
      )
      .refine((value) => Object.keys(value).length <= 20, {
        message: "At most 20 mappings",
      })
      .openapi({
        description:
          "Post status ID for each external issue status, at most 20. Null ignores that status. Statuses left out are ignored too.",
        example: {
          Closed: "post_status_01m8rxs5z8e8mtfnjpm7daknbw",
          Open: null,
        },
      }),
  }),
  response: z.object({ mappings: mappingList }),
  responseDescription: "The saved mappings",
  errors: {
    ...errors,
    404: "No active integration with this ID, or a status ID is not a post status of this workspace",
  },
  event: ({ params }) => ({
    type: "integration.status_mappings_updated",
    entityType: "integration",
    entityId: params.integrationId,
  }),
  handler: async ({ db, params, body }) => {
    const { row, provider, config } = await syncable(db, params.integrationId);
    const unknown = Object.keys(body.mappings).filter(
      (key) => !provider.statuses.includes(key),
    );
    if (unknown.length)
      throw new HTTPException(400, {
        message: `Unknown external status: ${unknown.join(", ")}`,
      });
    const { mappings } = body;
    const mapped = Object.values(mappings).filter((id) => id !== null);
    const ids = [...new Set(mapped)];
    const found = ids.length
      ? await db
          .select({ id: postStatuses.id })
          .from(postStatuses)
          .where(inArray(postStatuses.id, ids))
      : [];
    if (found.length !== ids.length)
      throw new HTTPException(404, { message: "Status not found" });
    await db
      .update(integrations)
      .set({
        config: { ...config, statusMappings: body.mappings },
        updatedAt: new Date(),
      })
      .where(eq(integrations.id, row.id));
    return { mappings: listOf(body.mappings) };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...getStatusSync)
  .openapi(...enableStatusSync)
  .openapi(...disableStatusSync)
  .openapi(...setMappings);
