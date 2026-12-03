import {
  apiRouter,
  type BaseVariables,
  createRoute,
  errorResponse,
  jsonResponse,
} from "../openapi";
import { listWorkspaceProjectAccess } from "../project-access/list-workspace-project-access";
import {
  requireApiKeyScope,
  requireWorkspacePermission,
  workspacePermissionChecker,
} from "../utils/require-workspace-permission";
import { workspaceAccess } from "../utils/workspace-access-middleware";
import getMyCapabilitiesCtrl from "./controllers/get-my-capabilities";
import getMyProjectAccessCtrl from "./controllers/get-my-project-access";
import getWorkspaceCtrl from "./controllers/get-workspace";
import getWorkspaceMembersCtrl from "./controllers/get-workspace-members";
import listWorkspacesCtrl from "./controllers/list-workspaces";
import updateMemberProjectAccessCtrl from "./controllers/update-member-project-access";
import oidcMappingRoutes from "./oidc-mappings";
import ownershipTransferRoutes from "./ownership-transfer";
import {
  memberProjectAccessListSchema,
  memberProjectAccessSchema,
  workspaceCapabilitiesSchema,
  workspaceListSchema,
  workspaceMemberListSchema,
  workspaceSchema,
} from "./response";
import {
  updateMemberProjectAccessBody,
  workspaceIdParam,
  workspaceMemberParam,
  workspaceMembersQuery,
} from "./schema";

const listWorkspacesRoute = createRoute({
  method: "get",
  operationId: "listWorkspaces",
  path: "/",
  tags: ["Workspaces"],
  summary: "List workspaces",
  description:
    "Lists the workspaces the caller is a member of where one of the caller's roles grants `workspace:read`, with the caller's role in each, sorted by name (case-insensitive). Instance admins get every workspace they are a member of, and only those. Archived workspaces are left out. The list is not paginated. With an API key, the key needs the `workspace:read` scope.",
  middleware: [requireApiKeyScope({ workspace: ["read"] })] as const,
  responses: {
    200: jsonResponse(
      "The caller's workspaces, sorted by name",
      workspaceListSchema,
    ),
    403: errorResponse(
      "The API key lacks the `workspace:read` scope (code `API_KEY_SCOPE`)",
    ),
  },
});

const getWorkspaceRoute = createRoute({
  method: "get",
  operationId: "getWorkspace",
  path: "/{workspaceId}",
  tags: ["Workspaces"],
  summary: "Get workspace",
  description:
    "Returns a workspace where one of the caller's roles grants `workspace:read`, with the caller's role. Instance admins can get any workspace, with a null role when they are not a member. An archived workspace returns 403 with the code `WORKSPACE_ARCHIVED` to anyone who could otherwise read it. With an API key, the key needs the `workspace:read` scope.",
  middleware: [requireApiKeyScope({ workspace: ["read"] })] as const,
  request: { params: workspaceIdParam },
  responses: {
    200: jsonResponse("The workspace", workspaceSchema),
    403: errorResponse(
      "The API key lacks the `workspace:read` scope (code `API_KEY_SCOPE`), or the workspace is archived (code `WORKSPACE_ARCHIVED`)",
    ),
    404: errorResponse(
      "Workspace not found, the caller is not a member of it, or none of their roles grants `workspace:read`",
    ),
  },
});

const getWorkspaceMembersRoute = createRoute({
  method: "get",
  operationId: "getWorkspaceMembers",
  path: "/{workspaceId}/members",
  tags: ["Workspaces"],
  summary: "List workspace members",
  description:
    "Lists the members of a workspace with their role, in no particular order. The list is not paginated. Pass `projectId` to get only the members who can access that project; the caller must be able to access that project too. Requires the `workspace:read` workspace permission.",
  middleware: [
    workspaceAccess.fromParam("workspaceId"),
    requireWorkspacePermission({ workspace: ["read"] }),
  ] as const,
  request: { params: workspaceIdParam, query: workspaceMembersQuery },
  responses: {
    200: jsonResponse("Members of the workspace", workspaceMemberListSchema),
    403: errorResponse(
      "Missing the `workspace:read` permission, no access to the project in `projectId`, or the workspace is archived (code `WORKSPACE_ARCHIVED`)",
    ),
    404: errorResponse(
      "Workspace not found or the caller is not a member, or the project in `projectId` is not in this workspace",
    ),
  },
});

const getWorkspaceProjectAccessRoute = createRoute({
  method: "get",
  operationId: "getWorkspaceProjectAccess",
  path: "/{workspaceId}/project-access",
  tags: ["Workspaces"],
  summary: "List member project access",
  description:
    "Lists the members who are limited to selected projects, with the projects each one can access, in no particular order. Everyone else in the workspace can access every project. A caller whose own access is limited only sees the projects they can access. Requires the `member:update` workspace permission.",
  middleware: [
    workspaceAccess.fromParam("workspaceId"),
    requireWorkspacePermission({ member: ["update"] }),
  ] as const,
  request: { params: workspaceIdParam },
  responses: {
    200: jsonResponse(
      "Members limited to selected projects",
      memberProjectAccessListSchema,
    ),
    403: errorResponse(
      "Missing the `member:update` permission, or the workspace is archived (code `WORKSPACE_ARCHIVED`)",
    ),
    404: errorResponse("Workspace not found or the caller is not a member"),
  },
});

const getMyProjectAccessRoute = createRoute({
  method: "get",
  operationId: "getMyProjectAccess",
  path: "/{workspaceId}/project-access/me",
  tags: ["Workspaces"],
  summary: "Get my project access",
  description:
    "Returns the caller's own project access in the workspace: every project, or the selected projects they are limited to. Owners and instance admins always get every project. Any member can call it; no workspace permission is needed.",
  middleware: [workspaceAccess.fromParam("workspaceId")] as const,
  request: { params: workspaceIdParam },
  responses: {
    200: jsonResponse("The caller's project access", memberProjectAccessSchema),
    403: errorResponse("The workspace is archived (code `WORKSPACE_ARCHIVED`)"),
    404: errorResponse("Workspace not found or the caller is not a member"),
  },
});

const getMyCapabilitiesRoute = createRoute({
  method: "get",
  operationId: "getMyWorkspaceCapabilities",
  path: "/{workspaceId}/capabilities",
  tags: ["Workspaces"],
  summary: "Get my workspace capabilities",
  description:
    "Checks every named workspace action for the caller in one request and returns which of them the caller's roles allow, narrowed by the API key's scope when one is used. Instance admins are allowed everything. Any member can call it; no workspace permission is needed.",
  middleware: [workspaceAccess.fromParamAllowLimited("workspaceId")] as const,
  request: { params: workspaceIdParam },
  responses: {
    200: jsonResponse(
      "The caller's capabilities in the workspace",
      workspaceCapabilitiesSchema,
    ),
    403: errorResponse("The workspace is archived (code `WORKSPACE_ARCHIVED`)"),
    404: errorResponse("Workspace not found or the caller is not a member"),
  },
});

const updateMemberProjectAccessRoute = createRoute({
  method: "put",
  operationId: "updateMemberProjectAccess",
  path: "/{workspaceId}/members/{userId}/project-access",
  tags: ["Workspaces"],
  summary: "Update member project access",
  description:
    "Gives a member access to every project, or limits them to selected projects, replacing their previous access. Owners always access every project, you can't change your own access, and you can only give access to projects you can access yourself. A caller whose own access is limited can't limit a member who can access every project, and the member keeps any project grants the caller can't see. Tasks assigned to the member in projects they lose access to are unassigned, each with an `unassigned` activity. Publishes a `project_access.updated` event and, for each project with unassigned tasks, a `task.bulk_unassigned` event. Requires the `member:update` workspace permission.",
  middleware: [
    workspaceAccess.fromParam("workspaceId"),
    requireWorkspacePermission({ member: ["update"] }),
  ] as const,
  request: {
    params: workspaceMemberParam,
    body: {
      required: true,
      content: {
        "application/json": { schema: updateMemberProjectAccessBody },
      },
    },
  },
  responses: {
    200: jsonResponse(
      "The member's project access as requested. Project grants kept because the caller can't see them are not included.",
      memberProjectAccessSchema,
    ),
    400: errorResponse(
      "Invalid body, the member is an owner and `projectAccess` is `selected`, or some selected projects don't belong to this workspace",
    ),
    403: errorResponse(
      "Missing the `member:update` permission, changing your own access, giving access to projects you can't access yourself, limiting a member who can access every project while your own access is limited, or the workspace is archived (code `WORKSPACE_ARCHIVED`)",
    ),
    404: errorResponse(
      "Workspace not found or the caller is not a member, or the member is not in this workspace",
    ),
  },
});

const workspace = apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(listWorkspacesRoute, async (c) =>
    c.json(await listWorkspacesCtrl(c.get("userId")), 200),
  )
  .openapi(getWorkspaceRoute, async (c) =>
    c.json(
      await getWorkspaceCtrl(c.req.valid("param").workspaceId, c.get("userId")),
      200,
    ),
  )
  .openapi(getWorkspaceMembersRoute, async (c) =>
    c.json(
      await getWorkspaceMembersCtrl({
        workspaceId: c.get("workspaceId"),
        userId: c.get("userId"),
        projectId: c.req.valid("query").projectId,
      }),
      200,
    ),
  )
  .openapi(getMyProjectAccessRoute, async (c) =>
    c.json(
      await getMyProjectAccessCtrl(c.get("workspaceId"), c.get("userId")),
      200,
    ),
  )
  .openapi(getMyCapabilitiesRoute, async (c) =>
    c.json(getMyCapabilitiesCtrl(await workspacePermissionChecker(c)), 200),
  )
  .openapi(getWorkspaceProjectAccessRoute, async (c) =>
    c.json(
      await listWorkspaceProjectAccess(c.get("workspaceId"), c.get("userId")),
      200,
    ),
  )
  .openapi(updateMemberProjectAccessRoute, async (c) => {
    const { userId } = c.req.valid("param");
    const body = c.req.valid("json");
    return c.json(
      await updateMemberProjectAccessCtrl({
        workspaceId: c.get("workspaceId"),
        actorId: c.get("userId"),
        userId,
        projectAccess: body.projectAccess,
        projectIds: body.projectIds,
      }),
      200,
    );
  })
  .route("/", oidcMappingRoutes)
  .route("/", ownershipTransferRoutes);

export default workspace;
