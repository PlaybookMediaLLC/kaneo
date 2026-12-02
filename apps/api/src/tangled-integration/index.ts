import { projectIdParam } from "../integrations/schema";
import {
  apiRouter,
  type BaseVariables,
  createRoute,
  errorResponse,
  jsonResponse,
} from "../openapi";
import { requireWorkspacePermission } from "../utils/require-workspace-permission";
import { workspaceAccess } from "../utils/workspace-access-middleware";
import createTangledIntegration from "./controllers/create-tangled-integration";
import deleteTangledIntegration from "./controllers/delete-tangled-integration";
import { getTangledOutcome } from "./controllers/get-tangled-outcome";
import { getTangledIntegration } from "./controllers/project-connection";
import updateTangledIntegration from "./controllers/update-tangled-integration";
import {
  tangledDeleteResultSchema,
  tangledProjectConnectionSchema,
  tangledOutcomeSchema,
} from "./response";
import {
  tangledProjectConnectionBody,
  updateTangledProjectConnectionBody,
} from "./schema";

const manage = [
  workspaceAccess.fromProject("projectId"),
  requireWorkspacePermission({ workspace: ["manage_settings"] }),
];
const read = [
  workspaceAccess.fromProject("projectId"),
  requireWorkspacePermission({ project: ["read"] }),
];

const getRoute = createRoute({
  method: "get",
  path: "/project/{projectId}",
  operationId: "getTangledProjectIntegration",
  tags: ["Tangled"],
  summary: "Get Tangled project connection",
  description:
    "Returns the project's Tangled connection, or null when none is configured. The webhook secret is never returned; `hasSecret` says whether one is stored. Requires the `project:read` workspace permission and access to the project.",
  middleware: read,
  request: { params: projectIdParam },
  responses: {
    200: jsonResponse(
      "Tangled connection, or null when disconnected",
      tangledProjectConnectionSchema.nullable(),
    ),
    403: errorResponse(
      "No access to the project, or missing project:read permission",
    ),
    404: errorResponse(
      "Project not found, or the caller is not a member of its workspace",
    ),
  },
});
const createRouteDefinition = createRoute({
  method: "post",
  path: "/project/{projectId}",
  operationId: "createTangledProjectIntegration",
  tags: ["Tangled"],
  summary: "Connect a Tangled repository",
  description:
    "Connects a project to a Tangled repository. When `isActive` is `true`, the repository is first read from the Tangled read API at `baseUrl` by `repositoryDid`, and its webhook identity must match `repositoryId`. A project can have one Tangled connection. After connecting, add a webhook in Tangled that posts to the returned `webhookUrl` with the same secret. Requires the `workspace:manage_settings` workspace permission.",
  middleware: manage,
  request: {
    params: projectIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: tangledProjectConnectionBody } },
    },
  },
  responses: {
    200: jsonResponse(
      "Stored Tangled connection",
      tangledProjectConnectionSchema,
    ),
    400: errorResponse(
      "Invalid body or connection settings, or the repository's webhook identity does not match `repositoryId`",
    ),
    403: errorResponse(
      "No access to the project, or missing workspace:manage_settings",
    ),
    404: errorResponse(
      "Project not found, or the caller is not a member of its workspace",
    ),
    409: errorResponse("The project already has a Tangled connection"),
    502: errorResponse(
      "The Tangled read API could not be reached or did not return the repository; check `baseUrl` and `repositoryDid`, then retry",
    ),
  },
});
const updateRoute = createRoute({
  method: "patch",
  path: "/project/{projectId}",
  operationId: "updateTangledProjectIntegration",
  tags: ["Tangled"],
  summary: "Update Tangled project connection",
  description:
    "Updates the project's Tangled connection. Send at least one field; omitted fields keep their current values, and omitting `webhookSecret` keeps the stored secret. `repositoryDid` cannot change; disconnect and reconnect to use another repository. When the resulting connection is active, the repository is verified again against the Tangled read API. The update only applies if the connection did not change during the request. Requires the `workspace:manage_settings` workspace permission.",
  middleware: manage,
  request: {
    params: projectIdParam,
    body: {
      required: true,
      content: {
        "application/json": { schema: updateTangledProjectConnectionBody },
      },
    },
  },
  responses: {
    200: jsonResponse(
      "Updated Tangled connection",
      tangledProjectConnectionSchema,
    ),
    400: errorResponse(
      "Empty body, invalid resulting connection settings, or the repository's webhook identity does not match `repositoryId`",
    ),
    403: errorResponse(
      "No access to the project, or missing workspace:manage_settings",
    ),
    404: errorResponse(
      "Project not found, the caller is not a member of its workspace, or the project has no Tangled connection",
    ),
    409: errorResponse(
      "Connection changed, or a different repository DID requires disconnecting and reconnecting",
    ),
    502: errorResponse(
      "The Tangled read API could not be reached or did not return the repository; check `baseUrl` and `repositoryDid`, then retry",
    ),
  },
});
const deleteRoute = createRoute({
  method: "delete",
  path: "/project/{projectId}",
  operationId: "deleteTangledProjectIntegration",
  tags: ["Tangled"],
  summary: "Disconnect Tangled project",
  description:
    "Disconnects the project from Tangled by deleting the connection and its stored webhook secret. Later deliveries to its webhook URL return 404. Publishes a `project.updated` event. Requires the `workspace:manage_settings` workspace permission.",
  middleware: manage,
  request: { params: projectIdParam },
  responses: {
    200: jsonResponse("Disconnected Tangled", tangledDeleteResultSchema),
    403: errorResponse(
      "No access to the project, or missing workspace:manage_settings",
    ),
    404: errorResponse(
      "Project not found, the caller is not a member of its workspace, or the project has no Tangled connection",
    ),
  },
});

const outcomeRoute = createRoute({
  method: "get",
  path: "/project/{projectId}/outcome",
  operationId: "getTangledOutcome",
  tags: ["Tangled"],
  summary: "Get the latest sanitized Tangled processing outcome",
  description:
    "Returns the latest processing outcome of the project's Tangled connection, from either a webhook delivery or the scheduled branch reconciliation. Only the most recent outcome is kept, and no webhook payload is stored. Returns null before anything has been processed. Requires the `workspace:manage_settings` workspace permission.",
  middleware: manage,
  request: { params: projectIdParam },
  responses: {
    200: jsonResponse(
      "Latest outcome, or null before a delivery",
      tangledOutcomeSchema.nullable(),
    ),
    403: errorResponse(
      "No access to the project, or missing workspace:manage_settings",
    ),
    404: errorResponse(
      "Project not found, the caller is not a member of its workspace, or the project has no Tangled connection",
    ),
  },
});

const tangledIntegration = apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(outcomeRoute, async (c) =>
    c.json(await getTangledOutcome(c.req.valid("param").projectId), 200),
  )
  .openapi(getRoute, async (c) => {
    const { projectId } = c.req.valid("param");
    return c.json(await getTangledIntegration(projectId), 200);
  })
  .openapi(createRouteDefinition, async (c) => {
    const { projectId } = c.req.valid("param");
    return c.json(
      await createTangledIntegration({ projectId, body: c.req.valid("json") }),
      200,
    );
  })
  .openapi(updateRoute, async (c) => {
    const { projectId } = c.req.valid("param");
    return c.json(
      await updateTangledIntegration({ projectId, body: c.req.valid("json") }),
      200,
    );
  })
  .openapi(deleteRoute, async (c) => {
    const { projectId } = c.req.valid("param");
    return c.json(await deleteTangledIntegration(projectId), 200);
  });

export default tangledIntegration;
