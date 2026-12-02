import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import {
  integrationEventMappings as mappings,
  integrations,
} from "../../database/quills/schema/integrations";
import { defineQuillsRoute } from "../framework/define-route";
import { catalog, deliveredEvent } from "./catalog";
import {
  DEFAULT_TARGET,
  channelView,
  channelsOf,
  eventState,
  mappingColumns,
  upsert,
} from "./channels";
import {
  checkEvents,
  findIntegration,
  integrationParams,
  integrationSummary,
  summary,
  summaryColumns,
} from "./connect";

// Credentials live encrypted in integrations.secrets; no route selects that column.
const errors = {
  403: "The caller lacks the required permission, or the API key lacks its scope",
  404: "No integration with this ID in the workspace",
};

const listIntegrations = defineQuillsRoute({
  method: "get",
  path: "/integrations",
  operationId: "listQuillsIntegrations",
  summary: "List connected integrations",
  description:
    "Lists the workspace's provider connections, ordered by provider key, at most 100. Credentials are never returned. Requires the `read` permission.",
  action: "read",
  response: z.object({
    integrations: z.array(integrationSummary).openapi({
      description: "Connections, ordered by `integrationType`.",
    }),
  }),
  responseDescription: "Connections without their credentials",
  errors: { 403: errors[403] },
  handler: async ({ db }) => ({
    integrations: (
      await db
        .select(summaryColumns)
        .from(integrations)
        .orderBy(integrations.integrationType)
        .limit(100)
    ).map(summary),
  }),
});

const listCatalog = defineQuillsRoute({
  method: "get",
  path: "/integration-catalog",
  operationId: "listQuillsIntegrationCatalog",
  summary: "List the integration catalog",
  description:
    "Lists the providers that this build knows, with static metadata: the same for every workspace, and it does not say whether a provider is connected (see `listQuillsIntegrations`). Providers that this build can connect come first, then providers listed as not available yet. Requires the `read` permission.",
  action: "read",
  response: z.object({
    providers: z
      .array(
        z.object({
          id: z.string().openapi({
            description:
              "Provider key. It is the `integrationType` of a connection to this provider.",
            example: "slack",
          }),
          name: z.string().openapi({
            description: "Display name of the provider.",
            example: "Slack",
          }),
          category: z.string().openapi({
            description:
              "Provider group: `automation`, `notifications`, `issue_tracking`, `support_crm` or `user_data`.",
            example: "notifications",
          }),
          description: z.string().openapi({
            description:
              "One sentence about what the connection does. `Not available in this build.` for a provider that cannot be connected yet.",
          }),
          available: z.boolean().openapi({
            description:
              "True when this build can connect the provider. False for a provider listed for later.",
          }),
          events: z.array(z.string()).openapi({
            description:
              "Event types that the provider can deliver: `post.created`, `post.status_changed` and `comment.created`. Empty for a provider that only reads data (CRM lookups, Segment) or is not available.",
            example: ["post.created", "post.status_changed", "comment.created"],
          }),
        }),
      )
      .openapi({
        description:
          "The known providers: those this build can connect first, then those not available yet",
      }),
  }),
  responseDescription: "The catalog",
  errors: { 403: errors[403] },
  handler: async () => ({ providers: catalog }),
});

const getIntegration = defineQuillsRoute({
  method: "get",
  path: "/integrations/{integrationId}",
  operationId: "getQuillsIntegration",
  summary: "Get an integration with its event mappings and channels",
  description:
    "Returns one connection with its delivery health, the event types that it sends to the connection itself, and its channels (targets inside the provider account), ordered by channel, then event type. Credentials are never returned. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params: integrationParams,
  response: z.object({
    integration: integrationSummary
      .extend({
        lastOutboundAt: z.string().nullable().openapi({
          description:
            "When the last delivery to the provider succeeded (ISO 8601, UTC). Null when none has succeeded yet.",
          example: "2026-11-30T14:05:00.000Z",
        }),
        lastError: z.string().nullable().openapi({
          description:
            "Fixed, human-readable text of the last failed delivery. Provider responses never appear here. Null after a successful delivery.",
          example: "The provider rejected the saved credentials.",
        }),
        lastErrorAt: z.string().nullable().openapi({
          description:
            "When the last delivery failed (ISO 8601, UTC). Null after a successful delivery.",
          example: "2026-11-30T14:05:00.000Z",
        }),
        errorCount: z.number().openapi({
          description:
            "Failed deliveries since the last successful one or the last reconnect.",
          example: 0,
        }),
      })
      .openapi({
        description:
          "The connection, without credentials, with its delivery health, event mappings and channels",
      }),
    eventMappings: z.array(eventState).openapi({
      description:
        "Event types sent to the connection itself (for example a webhook URL), each on or off. Channel mappings are in `channels`.",
    }),
    channels: z.array(channelView).openapi({
      description:
        "Targets inside the provider account, such as a Slack channel or a GitHub repository. Empty for a provider that sends to its connection.",
    }),
  }),
  responseDescription: "The connection without its credentials",
  errors,
  handler: async ({ db, params }) => {
    const [row] = await db
      .select({
        ...summaryColumns,
        lastOutboundAt: integrations.lastOutboundAt,
        lastError: integrations.lastError,
        lastErrorAt: integrations.lastErrorAt,
        errorCount: integrations.errorCount,
      })
      .from(integrations)
      .where(eq(integrations.id, params.integrationId));
    if (!row) throw new HTTPException(404, { message: errors[404] });
    const rows = await db
      .select(mappingColumns)
      .from(mappings)
      .where(eq(mappings.integrationId, params.integrationId))
      .orderBy(mappings.targetKey, mappings.eventType)
      .limit(1000);
    return {
      integration: {
        ...summary(row),
        lastOutboundAt: row.lastOutboundAt?.toISOString() ?? null,
        lastError: row.lastError,
        lastErrorAt: row.lastErrorAt?.toISOString() ?? null,
        errorCount: row.errorCount,
      },
      eventMappings: rows
        .filter((mapping) => mapping.targetKey === DEFAULT_TARGET)
        .map(({ eventType, enabled }) => ({ eventType, enabled })),
      channels: channelsOf(rows),
    };
  },
});

const updateIntegration = defineQuillsRoute({
  method: "patch",
  path: "/integrations/{integrationId}",
  operationId: "updateQuillsIntegration",
  summary: "Enable or pause an integration and set its event mappings",
  description:
    "Pauses or resumes a connection and turns event types on or off for the connection itself (the default target). Send at least one field. A paused integration sends no deliveries and its provider webhooks are refused. An event type that the provider does not deliver is refused. Channel mappings are unchanged. Records an `integration.updated` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params: integrationParams,
  body: z
    .object({
      enabled: z.boolean().optional().openapi({
        description:
          "True sets the status to `active`, false to `paused`. Omitted: the status stays.",
      }),
      eventMappings: z
        .array(
          z.object({
            eventType: deliveredEvent.openapi({
              description: "Event type to turn on or off.",
              example: "post.created",
            }),
            enabled: z.boolean().openapi({
              description: "True sends this event type; false stops it.",
            }),
          }),
        )
        .min(1)
        .max(20)
        .optional()
        .openapi({
          description:
            "Event types to set for the connection itself. Listed types are created or updated; unlisted ones keep their state. When a type appears twice, the last entry wins. Omitted: no change.",
        }),
    })
    .refine((value) => Object.keys(value).length > 0, "Nothing to update"),
  response: z.object({
    integration: integrationSummary.openapi({
      description: "The connection after the update.",
    }),
  }),
  responseDescription: "The updated connection",
  errors,
  event: ({ params }) => ({
    type: "integration.updated",
    entityType: "integration",
    entityId: params.integrationId,
  }),
  handler: async ({ db, params, body }) => {
    const current = await findIntegration(db, params.integrationId);
    if (body.eventMappings) {
      checkEvents(
        current.integrationType,
        body.eventMappings.map((mapping) => mapping.eventType),
      );
      await upsert(
        db,
        params.integrationId,
        DEFAULT_TARGET,
        body.eventMappings,
        null,
      );
    }
    const [row] = await db
      .update(integrations)
      .set({
        status:
          body.enabled === undefined
            ? undefined
            : body.enabled
              ? "active"
              : "paused",
        updatedAt: new Date(),
      })
      .where(eq(integrations.id, params.integrationId))
      .returning(summaryColumns);
    return { integration: summary(row!) };
  },
});

const deleteIntegration = defineQuillsRoute({
  method: "delete",
  path: "/integrations/{integrationId}",
  operationId: "deleteQuillsIntegration",
  summary: "Disconnect an integration",
  description:
    "Deletes the connection, its credentials, event mappings and external links. Queued deliveries are cancelled. The sync history rows stay as evidence, but no route lists them without the connection. Nothing is sent to the provider: remove any webhook there yourself. Records an `integration.deleted` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params: integrationParams,
  response: z.object({
    deleted: z.boolean().openapi({
      description: "Always true. A missing integration gives 404.",
    }),
  }),
  responseDescription: "Integration deleted",
  errors,
  event: ({ params }) => ({
    type: "integration.deleted",
    entityType: "integration",
    entityId: params.integrationId,
  }),
  handler: async ({ db, params }) => {
    const rows = await db
      .delete(integrations)
      .where(eq(integrations.id, params.integrationId))
      .returning({ id: integrations.id });
    if (!rows.length) throw new HTTPException(404, { message: errors[404] });
    return { deleted: true };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listIntegrations)
  .openapi(...listCatalog)
  .openapi(...getIntegration)
  .openapi(...updateIntegration)
  .openapi(...deleteIntegration);
