import { and, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../database";
import { integrationTable } from "../database/schema";
import { maskWebhookUrl } from "../integrations/mask-webhook-url";
import { deletedSchema, projectIdParam } from "../integrations/schema";
import {
  apiRouter,
  type BaseVariables,
  createRoute,
  errorResponse,
  jsonResponse,
} from "../openapi";
import {
  type DiscordConfig,
  defaultDiscordEvents,
  normalizeDiscordConfig,
  validateDiscordConfig,
} from "../plugins/discord/config";
import { requireWorkspacePermission } from "../utils/require-workspace-permission";
import { workspaceAccess } from "../utils/workspace-access-middleware";
import { discordIntegrationSchema } from "./response";
import { createDiscordBody, updateDiscordBody } from "./schema";

function toResponse(integration: {
  id: string;
  projectId: string;
  config: string;
  isActive: boolean | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  const config = normalizeDiscordConfig(
    JSON.parse(integration.config) as DiscordConfig,
  );

  return {
    id: integration.id,
    projectId: integration.projectId,
    channelName: config.channelName ?? null,
    webhookConfigured: Boolean(config.webhookUrl),
    maskedWebhookUrl: config.webhookUrl
      ? maskWebhookUrl(config.webhookUrl)
      : "",
    events: {
      ...defaultDiscordEvents,
      ...config.events,
    },
    isActive: integration.isActive,
    createdAt: integration.createdAt,
    updatedAt: integration.updatedAt,
  };
}

async function getDiscordIntegration(projectId: string) {
  const integration = await db.query.integrationTable.findFirst({
    where: and(
      eq(integrationTable.projectId, projectId),
      eq(integrationTable.type, "discord"),
    ),
  });

  if (!integration) {
    return null;
  }

  return toResponse(integration);
}

const manageAccess = [
  workspaceAccess.fromProject("projectId"),
  requireWorkspacePermission({ workspace: ["manage_settings"] }),
];

const getDiscordIntegrationRoute = createRoute({
  method: "get",
  operationId: "getDiscordIntegration",
  path: "/project/{projectId}",
  tags: ["Discord"],
  summary: "Get Discord integration",
  description:
    "Returns the project's Discord integration, or `null` when none is configured. Requires access to the project and the `project:read` workspace permission.",
  middleware: [
    workspaceAccess.fromProject("projectId"),
    requireWorkspacePermission({ project: ["read"] }),
  ] as const,
  request: { params: projectIdParam },
  responses: {
    200: jsonResponse(
      "The Discord integration, or null when the project has none",
      discordIntegrationSchema.nullable(),
    ),
    403: errorResponse(
      "No access to the project, or missing the `project:read` permission",
    ),
    404: errorResponse("Project not found"),
  },
});

const createDiscordIntegrationRoute = createRoute({
  method: "post",
  operationId: "createDiscordIntegration",
  path: "/project/{projectId}",
  tags: ["Discord"],
  summary: "Create Discord integration",
  description:
    "Creates the project's Discord integration, or replaces it when one exists. A replace overwrites the webhook URL, channel name and event toggles and turns the integration back on. The webhook URL is checked against Discord's webhook format but not called, so delivery failures show up only when an event is posted. Requires access to the project and the `workspace:manage_settings` workspace permission.",
  middleware: manageAccess,
  request: {
    params: projectIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: createDiscordBody } },
    },
  },
  responses: {
    200: jsonResponse(
      "The stored integration",
      discordIntegrationSchema.nullable(),
    ),
    400: errorResponse(
      "The webhook URL is not a Discord webhook URL (`Enter a valid Discord webhook URL`)",
    ),
    403: errorResponse(
      "No access to the project, or missing the `workspace:manage_settings` permission",
    ),
    404: errorResponse("Project not found"),
  },
});

const updateDiscordIntegrationRoute = createRoute({
  method: "patch",
  operationId: "updateDiscordIntegration",
  path: "/project/{projectId}",
  tags: ["Discord"],
  summary: "Update Discord integration",
  description:
    "Updates the project's Discord integration. Omitted fields keep their current value, and the event toggles sent are merged into the stored set. The resulting settings are validated as a whole. Requires access to the project and the `workspace:manage_settings` workspace permission.",
  middleware: manageAccess,
  request: {
    params: projectIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: updateDiscordBody } },
    },
  },
  responses: {
    200: jsonResponse(
      "The updated integration",
      discordIntegrationSchema.nullable(),
    ),
    400: errorResponse(
      "The resulting webhook URL is not a Discord webhook URL (`Enter a valid Discord webhook URL`)",
    ),
    403: errorResponse(
      "No access to the project, or missing the `workspace:manage_settings` permission",
    ),
    404: errorResponse(
      "Project not found, or the project has no Discord integration (`Discord integration not found`)",
    ),
  },
});

const deleteDiscordIntegrationRoute = createRoute({
  method: "delete",
  operationId: "deleteDiscordIntegration",
  path: "/project/{projectId}",
  tags: ["Discord"],
  summary: "Delete Discord integration",
  description:
    "Deletes the project's Discord integration and its settings. No further messages are posted. Requires access to the project and the `workspace:manage_settings` workspace permission.",
  middleware: manageAccess,
  request: { params: projectIdParam },
  responses: {
    200: jsonResponse("The integration was removed", deletedSchema),
    403: errorResponse(
      "No access to the project, or missing the `workspace:manage_settings` permission",
    ),
    404: errorResponse(
      "Project not found, or the project has no Discord integration (`Discord integration not found`)",
    ),
  },
});

const discordIntegration = apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(getDiscordIntegrationRoute, async (c) => {
    const { projectId } = c.req.valid("param");
    const integration = await getDiscordIntegration(projectId);
    return c.json(integration, 200);
  })
  .openapi(createDiscordIntegrationRoute, async (c) => {
    const { projectId } = c.req.valid("param");
    const body = c.req.valid("json");

    const config = normalizeDiscordConfig({
      webhookUrl: body.webhookUrl,
      channelName: body.channelName,
      events: body.events,
    });

    const validation = await validateDiscordConfig(config);
    if (!validation.valid) {
      throw new HTTPException(400, {
        message: validation.errors?.join(", ") ?? "Invalid config",
      });
    }

    await db
      .insert(integrationTable)
      .values({
        projectId,
        type: "discord",
        config: JSON.stringify(config),
        isActive: true,
      })
      .onConflictDoUpdate({
        target: [integrationTable.projectId, integrationTable.type],
        set: {
          config: JSON.stringify(config),
          isActive: true,
          updatedAt: new Date(),
        },
      });

    const integration = await getDiscordIntegration(projectId);
    return c.json(integration, 200);
  })
  .openapi(updateDiscordIntegrationRoute, async (c) => {
    const { projectId } = c.req.valid("param");
    const body = c.req.valid("json");

    const existing = await db.query.integrationTable.findFirst({
      where: and(
        eq(integrationTable.projectId, projectId),
        eq(integrationTable.type, "discord"),
      ),
    });

    if (!existing) {
      throw new HTTPException(404, {
        message: "Discord integration not found",
      });
    }

    const currentConfig = normalizeDiscordConfig(
      JSON.parse(existing.config) as DiscordConfig,
    );
    const nextConfig = normalizeDiscordConfig({
      webhookUrl: body.webhookUrl?.trim() || currentConfig.webhookUrl,
      channelName:
        body.channelName === undefined
          ? currentConfig.channelName
          : (body.channelName ?? undefined),
      events: {
        ...currentConfig.events,
        ...body.events,
      },
    });

    const validation = await validateDiscordConfig(nextConfig);
    if (!validation.valid) {
      throw new HTTPException(400, {
        message: validation.errors?.join(", ") ?? "Invalid config",
      });
    }

    await db
      .update(integrationTable)
      .set({
        config: JSON.stringify(nextConfig),
        isActive:
          body.isActive !== undefined
            ? body.isActive
            : (existing.isActive ?? true),
        updatedAt: new Date(),
      })
      .where(eq(integrationTable.id, existing.id));

    const integration = await getDiscordIntegration(projectId);
    return c.json(integration, 200);
  })
  .openapi(deleteDiscordIntegrationRoute, async (c) => {
    const { projectId } = c.req.valid("param");

    const existing = await db.query.integrationTable.findFirst({
      where: and(
        eq(integrationTable.projectId, projectId),
        eq(integrationTable.type, "discord"),
      ),
    });

    if (!existing) {
      throw new HTTPException(404, {
        message: "Discord integration not found",
      });
    }

    await db
      .delete(integrationTable)
      .where(eq(integrationTable.id, existing.id));
    return c.json({ success: true }, 200);
  });

export default discordIntegration;
