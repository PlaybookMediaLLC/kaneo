import { and, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../database";
import { integrationTable } from "../database/schema";
import { publishEvent } from "../events";
import { deletedSchema, projectIdParam } from "../integrations/schema";
import {
  apiRouter,
  type BaseVariables,
  createRoute,
  errorResponse,
  jsonResponse,
} from "../openapi";
import {
  defaultTelegramEvents,
  normalizeTelegramConfig,
  validateTelegramConfig,
} from "../plugins/telegram/config";
import { requireWorkspacePermission } from "../utils/require-workspace-permission";
import { workspaceAccess } from "../utils/workspace-access-middleware";
import {
  assertTelegramServerChange,
  getTelegramIntegration,
  updateTelegramIntegration,
} from "./controllers/telegram-controller";
import { telegramIntegrationSchema } from "./response";
import { createTelegramBody, updateTelegramBody } from "./schema";

function safePublishIntegrationEvent(
  eventName:
    | "integration.created"
    | "integration.updated"
    | "integration.deleted",
  data: {
    projectId: string;
    userId: string;
    integrationType: "telegram";
    integrationId: string;
    apiKeyId?: string;
  },
) {
  void publishEvent(eventName, data).catch((error) => {
    console.error(`Failed to publish ${eventName}:`, error);
  });
}

const manageAccess = [
  workspaceAccess.fromProject("projectId"),
  requireWorkspacePermission({ workspace: ["manage_settings"] }),
];

const getTelegramIntegrationRoute = createRoute({
  method: "get",
  operationId: "getTelegramIntegration",
  path: "/project/{projectId}",
  tags: ["Telegram"],
  summary: "Get Telegram integration",
  description:
    "Returns the project's Telegram integration, or `null` when none is configured. Requires access to the project and the `project:read` workspace permission.",
  middleware: [
    workspaceAccess.fromProject("projectId"),
    requireWorkspacePermission({ project: ["read"] }),
  ] as const,
  request: { params: projectIdParam },
  responses: {
    200: jsonResponse(
      "The Telegram integration, or null when the project has none",
      telegramIntegrationSchema.nullable(),
    ),
    403: errorResponse(
      "No access to the project, or missing the `project:read` permission",
    ),
    404: errorResponse("Project not found"),
  },
});

const createTelegramIntegrationRoute = createRoute({
  method: "post",
  operationId: "createTelegramIntegration",
  path: "/project/{projectId}",
  tags: ["Telegram"],
  summary: "Create Telegram integration",
  description:
    "Creates the project's Telegram integration, or replaces it when one exists. A replace overwrites every setting but keeps the current `isActive` value. The bot token and chat are checked for format only; nothing is sent to Telegram. A custom serverUrl must use https unless private destinations are allowed. Publishes an `integration.created` event, or `integration.updated` when replacing. Requires access to the project and the `workspace:manage_settings` workspace permission.",
  middleware: manageAccess,
  request: {
    params: projectIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: createTelegramBody } },
    },
  },
  responses: {
    200: jsonResponse(
      "The stored integration",
      telegramIntegrationSchema.nullable(),
    ),
    400: errorResponse(
      "The bot token, chat ID, forum topic ID or server URL is invalid, or the server URL uses plain http where that is not allowed",
    ),
    403: errorResponse(
      "No access to the project, or missing the `workspace:manage_settings` permission",
    ),
    404: errorResponse("Project not found"),
  },
});

const updateTelegramIntegrationRoute = createRoute({
  method: "patch",
  operationId: "updateTelegramIntegration",
  path: "/project/{projectId}",
  tags: ["Telegram"],
  summary: "Update Telegram integration",
  description:
    "Updates the project's Telegram integration. Omitted fields keep their current value; threadId and chatLabel accept null to clear them, and the event toggles sent are merged into the stored set. Changing serverUrl requires the bot token in the same request, because a saved token is only trusted for the server it was entered for. When nothing would change, the integration is returned as is and no event is published; otherwise an `integration.updated` event is published. Requires access to the project and the `workspace:manage_settings` workspace permission.",
  middleware: manageAccess,
  request: {
    params: projectIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: updateTelegramBody } },
    },
  },
  responses: {
    200: jsonResponse(
      "The updated integration",
      telegramIntegrationSchema.nullable(),
    ),
    400: errorResponse(
      "The resulting config failed validation, or serverUrl changed without a bot token (`Enter the bot token again when changing the Bot API server URL`)",
    ),
    403: errorResponse(
      "No access to the project, or missing the `workspace:manage_settings` permission",
    ),
    404: errorResponse(
      "Project not found, or the project has no Telegram integration (`Telegram integration not found`)",
    ),
    409: errorResponse(
      "The stored server URL differs from expectedServerUrl (`The Bot API server URL changed. Reload settings and try again.`)",
    ),
  },
});

const deleteTelegramIntegrationRoute = createRoute({
  method: "delete",
  operationId: "deleteTelegramIntegration",
  path: "/project/{projectId}",
  tags: ["Telegram"],
  summary: "Delete Telegram integration",
  description:
    "Deletes the project's Telegram integration and its settings, and publishes an `integration.deleted` event. No further messages are posted. Requires access to the project and the `workspace:manage_settings` workspace permission.",
  middleware: manageAccess,
  request: { params: projectIdParam },
  responses: {
    200: jsonResponse("The integration was removed", deletedSchema),
    403: errorResponse(
      "No access to the project, or missing the `workspace:manage_settings` permission",
    ),
    404: errorResponse(
      "Project not found, or the project has no Telegram integration (`Telegram integration not found`)",
    ),
  },
});

const telegramIntegration = apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(getTelegramIntegrationRoute, async (c) => {
    const { projectId } = c.req.valid("param");
    const integration = await getTelegramIntegration(projectId);
    return c.json(integration, 200);
  })
  .openapi(createTelegramIntegrationRoute, async (c) => {
    const { projectId } = c.req.valid("param");
    const body = c.req.valid("json");

    const config = normalizeTelegramConfig({
      botToken: body.botToken,
      serverUrl: body.serverUrl,
      chatId: body.chatId,
      threadId: body.threadId,
      chatLabel: body.chatLabel,
      events: { ...defaultTelegramEvents, ...body.events },
    });

    const validation = validateTelegramConfig(config);
    if (!validation.valid) {
      throw new HTTPException(400, {
        message: validation.errors?.join(", ") ?? "Invalid config",
      });
    }
    assertTelegramServerChange(config, null, true);

    const priorIntegration = await db.query.integrationTable.findFirst({
      where: and(
        eq(integrationTable.projectId, projectId),
        eq(integrationTable.type, "telegram"),
      ),
      columns: { id: true },
    });

    await db
      .insert(integrationTable)
      .values({
        projectId,
        type: "telegram",
        config: JSON.stringify(config),
        isActive: true,
      })
      .onConflictDoUpdate({
        target: [integrationTable.projectId, integrationTable.type],
        set: {
          config: JSON.stringify(config),
          updatedAt: new Date(),
        },
      });

    const integration = await getTelegramIntegration(projectId);
    if (!integration) {
      throw new HTTPException(500, {
        message: "Failed to load Telegram integration after save",
      });
    }

    const apiKey = c.get("apiKey");
    safePublishIntegrationEvent(
      priorIntegration ? "integration.updated" : "integration.created",
      {
        projectId,
        userId: c.get("userId"),
        integrationType: "telegram",
        integrationId: integration.id,
        ...(apiKey?.id ? { apiKeyId: apiKey.id } : {}),
      },
    );

    return c.json(integration, 200);
  })
  .openapi(updateTelegramIntegrationRoute, async (c) => {
    const { projectId } = c.req.valid("param");
    const body = c.req.valid("json");

    const { integration, changed } = await updateTelegramIntegration(
      projectId,
      body,
    );

    if (!changed) {
      return c.json(integration, 200);
    }

    const apiKey = c.get("apiKey");
    safePublishIntegrationEvent("integration.updated", {
      projectId,
      userId: c.get("userId"),
      integrationType: "telegram",
      integrationId: integration.id,
      ...(apiKey?.id ? { apiKeyId: apiKey.id } : {}),
    });

    return c.json(integration, 200);
  })
  .openapi(deleteTelegramIntegrationRoute, async (c) => {
    const { projectId } = c.req.valid("param");

    const existing = await db.query.integrationTable.findFirst({
      where: and(
        eq(integrationTable.projectId, projectId),
        eq(integrationTable.type, "telegram"),
      ),
    });

    if (!existing) {
      throw new HTTPException(404, {
        message: "Telegram integration not found",
      });
    }

    await db
      .delete(integrationTable)
      .where(eq(integrationTable.id, existing.id));

    const apiKey = c.get("apiKey");
    safePublishIntegrationEvent("integration.deleted", {
      projectId,
      userId: c.get("userId"),
      integrationType: "telegram",
      integrationId: existing.id,
      ...(apiKey?.id ? { apiKeyId: apiKey.id } : {}),
    });

    return c.json({ success: true }, 200);
  });

export default telegramIntegration;
