import { eq, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { settings } from "../../database/quills/schema/auth";
import {
  integrationPlatformCredentials as platform,
  integrations,
} from "../../database/quills/schema/integrations";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import { openCredentials } from "../framework/integration-config";
import { signedUrl } from "../integrations/oauth-providers";
import { SLACK_SCOPES } from "../integrations/providers/slack";

// The Slack assistant switch (settings.assistant_config agents.workspace.slack.enabled). When it is
// on, the signed Slack hook (integrations/slack-hook.ts) accepts mentions and direct messages, and
// the quills.ai worker answers them (engine/slack.ts).

const view = z.object({
  revision: z.number().openapi({
    description:
      "Assistant settings revision, shared with the assistant settings. Send it back as expectedRevision.",
    example: 7,
  }),
  enabled: z.boolean().openapi({
    description:
      "Whether the assistant answers mentions and direct messages in Slack",
    example: false,
  }),
  active: z.boolean().openapi({
    description: "Whether the workspace has an active Slack connection",
    example: true,
  }),
  missingScopes: z.array(z.string()).openapi({
    description:
      "Slack OAuth scopes that the assistant needs and the connection was not granted. Empty when none are missing.",
    example: ["app_mentions:read", "im:history"],
  }),
  signingConfigured: z.boolean().openapi({
    description: "Whether the Slack app's signing secret is saved",
    example: true,
  }),
  hookUrl: z.string().nullable().openapi({
    description:
      "The Event Subscriptions request URL to register in the Slack app. Null when Slack is not connected.",
    example:
      "https://cloud.example.com/api/quills-public/signed/integrations/slack/integration_01m8rxfrbhfzr9r837k90wcggm/hooks/events",
  }),
});
const stale = () =>
  new HTTPException(409, {
    message: "The settings changed since you read them. Reload them.",
  });

async function read(db: Database) {
  const [row] = await db
    .select({
      config: settings.assistantConfig,
      revision: settings.assistantConfigRevision,
    })
    .from(settings)
    .limit(1);
  if (!row) throw new Error("Albus workspace was not initialized");
  const [slack] = await db
    .select({
      id: integrations.id,
      status: integrations.status,
      config: integrations.config,
    })
    .from(integrations)
    .where(eq(integrations.integrationType, "slack"));
  const [app] = await db
    .select({ secrets: platform.secrets })
    .from(platform)
    .where(eq(platform.integrationType, "slack"));
  const scopes = (slack?.config as { scopes?: unknown } | undefined)?.scopes;
  const granted = new Set(
    (typeof scopes === "string" ? scopes : "").split(",").map((s) => s.trim()),
  );
  return {
    row,
    view: {
      revision: row.revision,
      enabled: row.config?.agents?.workspace?.slack?.enabled === true,
      active: slack?.status === "active",
      missingScopes: SLACK_SCOPES.filter((scope) => !granted.has(scope)),
      signingConfigured: Boolean(
        app && openCredentials(app.secrets)?.signingSecret,
      ),
      hookUrl: slack
        ? signedUrl(`/integrations/slack/${slack.id}/hooks/events`)
        : null,
    },
  };
}

const getSlackAgent = defineQuillsRoute({
  method: "get",
  path: "/assistant/slack",
  operationId: "getQuillsSlackAgentSettings",
  summary: "Get the Slack assistant settings",
  description:
    "Returns whether the assistant answers in Slack, and what it still needs: an active Slack connection with the assistant scopes, and the Slack app's signing secret. `hookUrl` is the Event Subscriptions URL to register in the Slack app. Requires the `manage_settings` permission.",
  action: "manage_settings",
  response: view,
  responseDescription: "The Slack assistant settings and their revision",
  handler: async ({ db }) => (await read(db)).view,
});

const setSlackAgent = defineQuillsRoute({
  method: "put",
  path: "/assistant/slack",
  operationId: "setQuillsSlackAssistantEnabled",
  summary: "Turn the Slack assistant on or off",
  description:
    "Turns the Slack assistant on or off. Send the revision you read; another writer's change since then returns 409, and a successful update increases the revision by one. Turning it on needs an active Slack connection with every scope in `missingScopes` granted, and the signing secret. Turning it off always succeeds. Records a `slack_agent.settings_updated` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  body: z.object({
    expectedRevision: z.number().int().min(1).max(2147483647).openapi({
      description:
        "The revision from your last read. A different current revision returns 409.",
      example: 7,
    }),
    enabled: z.boolean().openapi({
      description: "true: answer in Slack. false: stop answering.",
      example: true,
    }),
  }),
  response: view,
  responseDescription: "The updated Slack assistant settings",
  errors: {
    409: "Turning on while Slack is not active, misses a required scope or has no signing secret, or the settings revision changed since you read it",
  },
  event: (_input, result) => ({
    type: "slack_agent.settings_updated",
    entityType: "settings",
    entityId: "assistant",
    payload: { enabled: String(result.enabled) },
  }),
  handler: async ({ db, body }) => {
    const { row, view: current } = await read(db);
    if (row.revision !== body.expectedRevision) throw stale();
    if (
      body.enabled &&
      (!current.active ||
        current.missingScopes.length ||
        !current.signingConfigured)
    )
      throw new HTTPException(409, {
        message:
          "Reconnect Slack with the assistant permissions and save the Slack app's signing secret first.",
      });
    const agents = row.config?.agents;
    const [updated] = await db
      .update(settings)
      .set({
        assistantConfig: {
          ...row.config,
          agents: {
            ...agents,
            workspace: {
              ...agents?.workspace,
              slack: { ...agents?.workspace?.slack, enabled: body.enabled },
            },
          },
        },
        assistantConfigRevision: sql`${settings.assistantConfigRevision} + 1`,
      })
      .where(eq(settings.assistantConfigRevision, body.expectedRevision))
      .returning({ revision: settings.assistantConfigRevision });
    if (!updated) throw stale();
    return { ...current, revision: updated.revision, enabled: body.enabled };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...getSlackAgent)
  .openapi(...setSlackAgent);
