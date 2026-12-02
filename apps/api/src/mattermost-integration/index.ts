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
  defaultMattermostEvents,
  type MattermostConfig,
  normalizeMattermostConfig,
  validateMattermostConfig,
} from "../plugins/mattermost/config";
import { requireWorkspacePermission } from "../utils/require-workspace-permission";
import { workspaceAccess } from "../utils/workspace-access-middleware";
import { mattermostIntegrationSchema } from "./response";
import { createMattermostBody, updateMattermostBody } from "./schema";

function toResponse(integration: {
  id: string;
  projectId: string;
  config: string;
  isActive: boolean | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  const config = normalizeMattermostConfig(
    JSON.parse(integration.config) as MattermostConfig,
  );

  return {
    id: integration.id,
    projectId: integration.projectId,
    channelName: config.channelName ?? null,
    webhookConfigured: Boolean(config.webhookUrl),
    maskedWebhookUrl: maskWebhookUrl(config.webhookUrl),
    events: {
      ...defaultMattermostEvents,
      ...config.events,
    },
    isActive: integration.isActive,
    createdAt: integration.createdAt,
    updatedAt: integration.updatedAt,
  };
}

async function getMattermostIntegration(projectId: string) {
  const integration = await db.query.integrationTable.findFirst({
    where: and(
      eq(integrationTable.projectId, projectId),
      eq(integrationTable.type, "mattermost"),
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

const getMattermostIntegrationRoute = createRoute({
  method: "get",
  operationId: "getMattermostIntegration",
  path: "/project/{projectId}",
  tags: ["Mattermost"],
  summary: "Get Mattermost integration",
  description:
    "Returns the project's Mattermost integration, or `null` when none is configured. Requires access to the project and the `project:read` workspace permission.",
  middleware: [
    workspaceAccess.fromProject("projectId"),
    requireWorkspacePermission({ project: ["read"] }),
  ] as const,
  request: { params: projectIdParam },
  responses: {
    200: jsonResponse(
      "The Mattermost integration, or null when the project has none",
      mattermostIntegrationSchema.nullable(),
    ),
    403: errorResponse(
      "No access to the project, or missing the `project:read` permission",
    ),
    404: errorResponse("Project not found"),
  },
});

const createMattermostIntegrationRoute = createRoute({
  method: "post",
  operationId: "createMattermostIntegration",
  path: "/project/{projectId}",
  tags: ["Mattermost"],
  summary: "Create Mattermost integration",
  description:
    "Creates the project's Mattermost integration, or replaces it when one exists. A replace overwrites the webhook URL, channel name and event toggles and turns the integration back on. The webhook URL must use HTTPS and its host is resolved to check that it is a public address, but the webhook is not called, so delivery failures show up only when an event is posted. Requires access to the project and the `workspace:manage_settings` workspace permission.",
  middleware: manageAccess,
  request: {
    params: projectIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: createMattermostBody } },
    },
  },
  responses: {
    200: jsonResponse(
      "The stored integration",
      mattermostIntegrationSchema.nullable(),
    ),
    400: errorResponse(
      "The webhook URL does not use HTTPS, its host could not be resolved, or it resolves to a non-routable address",
    ),
    403: errorResponse(
      "No access to the project, or missing the `workspace:manage_settings` permission",
    ),
    404: errorResponse("Project not found"),
  },
});

const updateMattermostIntegrationRoute = createRoute({
  method: "patch",
  operationId: "updateMattermostIntegration",
  path: "/project/{projectId}",
  tags: ["Mattermost"],
  summary: "Update Mattermost integration",
  description:
    "Updates the project's Mattermost integration. Omitted fields keep their current value, and the event toggles sent are merged into the stored set. The resulting settings are validated as a whole, including the destination check on the webhook URL. Requires access to the project and the `workspace:manage_settings` workspace permission.",
  middleware: manageAccess,
  request: {
    params: projectIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: updateMattermostBody } },
    },
  },
  responses: {
    200: jsonResponse(
      "The updated integration",
      mattermostIntegrationSchema.nullable(),
    ),
    400: errorResponse(
      "The resulting webhook URL does not use HTTPS, its host could not be resolved, or it resolves to a non-routable address",
    ),
    403: errorResponse(
      "No access to the project, or missing the `workspace:manage_settings` permission",
    ),
    404: errorResponse(
      "Project not found, or the project has no Mattermost integration (`Mattermost integration not found`)",
    ),
  },
});

const deleteMattermostIntegrationRoute = createRoute({
  method: "delete",
  operationId: "deleteMattermostIntegration",
  path: "/project/{projectId}",
  tags: ["Mattermost"],
  summary: "Delete Mattermost integration",
  description:
    "Deletes the project's Mattermost integration and its settings. No further messages are posted. Requires access to the project and the `workspace:manage_settings` workspace permission.",
  middleware: manageAccess,
  request: { params: projectIdParam },
  responses: {
    200: jsonResponse("The integration was removed", deletedSchema),
    403: errorResponse(
      "No access to the project, or missing the `workspace:manage_settings` permission",
    ),
    404: errorResponse(
      "Project not found, or the project has no Mattermost integration (`Mattermost integration not found`)",
    ),
  },
});

const mattermostIntegration = apiRouter<
  BaseVariables & { workspaceId: string }
>()
  .openapi(getMattermostIntegrationRoute, async (c) => {
    const { projectId } = c.req.valid("param");
    const integration = await getMattermostIntegration(projectId);
    return c.json(integration, 200);
  })
  .openapi(createMattermostIntegrationRoute, async (c) => {
    const { projectId } = c.req.valid("param");
    const body = c.req.valid("json");

    const config = normalizeMattermostConfig({
      webhookUrl: body.webhookUrl,
      channelName: body.channelName,
      events: body.events,
    });

    const validation = await validateMattermostConfig(config);
    if (!validation.valid) {
      throw new HTTPException(400, {
        message: validation.errors?.join(", ") ?? "Invalid config",
      });
    }

    const existing = await db.query.integrationTable.findFirst({
      where: and(
        eq(integrationTable.projectId, projectId),
        eq(integrationTable.type, "mattermost"),
      ),
    });

    if (existing) {
      await db
        .update(integrationTable)
        .set({
          config: JSON.stringify(config),
          isActive: true,
          updatedAt: new Date(),
        })
        .where(eq(integrationTable.id, existing.id));
    } else {
      await db.insert(integrationTable).values({
        projectId,
        type: "mattermost",
        config: JSON.stringify(config),
        isActive: true,
      });
    }

    const integration = await getMattermostIntegration(projectId);
    return c.json(integration, 200);
  })
  .openapi(updateMattermostIntegrationRoute, async (c) => {
    const { projectId } = c.req.valid("param");
    const body = c.req.valid("json");

    const existing = await db.query.integrationTable.findFirst({
      where: and(
        eq(integrationTable.projectId, projectId),
        eq(integrationTable.type, "mattermost"),
      ),
    });

    if (!existing) {
      throw new HTTPException(404, {
        message: "Mattermost integration not found",
      });
    }

    const currentConfig = normalizeMattermostConfig(
      JSON.parse(existing.config) as MattermostConfig,
    );
    const nextConfig = normalizeMattermostConfig({
      webhookUrl:
        body.webhookUrl === undefined
          ? currentConfig.webhookUrl
          : body.webhookUrl.trim(),
      channelName:
        body.channelName === undefined
          ? currentConfig.channelName
          : (body.channelName ?? undefined),
      events: {
        ...currentConfig.events,
        ...body.events,
      },
    });

    const validation = await validateMattermostConfig(nextConfig);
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

    const integration = await getMattermostIntegration(projectId);
    return c.json(integration, 200);
  })
  .openapi(deleteMattermostIntegrationRoute, async (c) => {
    const { projectId } = c.req.valid("param");

    const existing = await db.query.integrationTable.findFirst({
      where: and(
        eq(integrationTable.projectId, projectId),
        eq(integrationTable.type, "mattermost"),
      ),
    });

    if (!existing) {
      throw new HTTPException(404, {
        message: "Mattermost integration not found",
      });
    }

    await db
      .delete(integrationTable)
      .where(eq(integrationTable.id, existing.id));
    return c.json({ success: true }, 200);
  });

export default mattermostIntegration;
