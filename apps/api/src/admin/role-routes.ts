import {
  apiRouter,
  createRoute,
  errorResponse,
  jsonResponse,
} from "../openapi";
import { requireUserSession } from "../utils/require-user-session";
import { adminAuditRequest } from "./audit/admin-audit-request";
import createInstanceRole from "./controllers/create-instance-role";
import deleteInstanceRole from "./controllers/delete-instance-role";
import listInstanceRoles from "./controllers/list-instance-roles";
import updateInstanceRole from "./controllers/update-instance-role";
import { requireInstancePermission } from "./roles/require-instance-permission";
import {
  deletedInstanceRoleSchema,
  instanceRoleBody,
  instanceRoleListSchema,
  instanceRoleParam,
  instanceRoleSchema,
} from "./roles/schema";

const forbidden = errorResponse(
  "The caller lacks the instance permission (code INSTANCE_PERMISSION_REQUIRED), or the request used an API key instead of a user session (code SESSION_REQUIRED)",
);
const roleBody = {
  required: true,
  content: { "application/json": { schema: instanceRoleBody } },
};

const listRolesRoute = createRoute({
  method: "get",
  operationId: "listInstanceRoles",
  path: "/",
  tags: ["Admin"],
  summary: "List custom instance roles",
  description:
    "Lists the custom instance roles in alphabetical order, with their permissions and how many users have each. The built-in `admin` (every permission) and `user` (none) roles are not listed. Requires the `users:read` instance permission; API keys are rejected.",
  middleware: [
    requireUserSession,
    requireInstancePermission("users:read"),
  ] as const,
  responses: {
    200: jsonResponse("Custom instance roles by name", instanceRoleListSchema),
    403: forbidden,
  },
});

const createRoleRoute = createRoute({
  method: "post",
  operationId: "createInstanceRole",
  path: "/",
  tags: ["Admin"],
  summary: "Create a custom instance role",
  description:
    "Creates a custom instance role that grants a set of instance permissions, and returns it. Assign it to users by name. Records `role.created` in the audit log. Requires the `roles:manage` instance permission, which only the built-in `admin` role has; API keys are rejected.",
  middleware: [
    requireUserSession,
    requireInstancePermission("roles:manage"),
  ] as const,
  request: { body: roleBody },
  responses: {
    201: jsonResponse("The new role", instanceRoleSchema),
    400: errorResponse(
      "A name that is not 2 to 32 lowercase letters, digits or hyphens starting with a letter, or an unknown permission, including `roles:manage`",
    ),
    403: forbidden,
    409: errorResponse(
      "The name is reserved for a built-in role (code ROLE_NAME_RESERVED), another role has it (code ROLE_NAME_TAKEN), or users already have a role with this name (code ROLE_NAME_IN_USE)",
    ),
  },
});

const updateRoleRoute = createRoute({
  method: "put",
  operationId: "updateInstanceRole",
  path: "/{roleId}",
  tags: ["Admin"],
  summary: "Update a custom instance role",
  description:
    "Replaces a custom role's name and permissions, and returns the role. Users who have it keep it under the new name, and permission changes apply to their next request. Records `role.updated` in the audit log with the rename and the added and removed permissions; a request that changes nothing records nothing. Requires the `roles:manage` instance permission; API keys are rejected.",
  middleware: [
    requireUserSession,
    requireInstancePermission("roles:manage"),
  ] as const,
  request: { params: instanceRoleParam, body: roleBody },
  responses: {
    200: jsonResponse("The updated role", instanceRoleSchema),
    400: errorResponse(
      "A name that is not 2 to 32 lowercase letters, digits or hyphens starting with a letter, or an unknown permission, including `roles:manage`",
    ),
    403: forbidden,
    404: errorResponse("No custom role has this ID (code ROLE_NOT_FOUND)"),
    409: errorResponse(
      "The new name is reserved for a built-in role (code ROLE_NAME_RESERVED), another role has it (code ROLE_NAME_TAKEN), or users already have a role with this name (code ROLE_NAME_IN_USE)",
    ),
  },
});

const deleteRoleRoute = createRoute({
  method: "delete",
  operationId: "deleteInstanceRole",
  path: "/{roleId}",
  tags: ["Admin"],
  summary: "Delete a custom instance role",
  description:
    "Deletes a custom role that no user has and that is not the default role for new users. Records `role.deleted` in the audit log. Requires the `roles:manage` instance permission; API keys are rejected.",
  middleware: [
    requireUserSession,
    requireInstancePermission("roles:manage"),
  ] as const,
  request: { params: instanceRoleParam },
  responses: {
    200: jsonResponse("The deleted role", deletedInstanceRoleSchema),
    403: forbidden,
    404: errorResponse("No custom role has this ID (code ROLE_NOT_FOUND)"),
    409: errorResponse(
      "Users still have this role (code ROLE_IN_USE), or it is the default role for new users (code ROLE_IS_DEFAULT)",
    ),
  },
});

const adminRoleRoutes = apiRouter()
  .openapi(listRolesRoute, async (c) => c.json(await listInstanceRoles(), 200))
  .openapi(createRoleRoute, async (c) =>
    c.json(
      await createInstanceRole(c.req.valid("json"), adminAuditRequest(c)),
      201,
    ),
  )
  .openapi(updateRoleRoute, async (c) =>
    c.json(
      await updateInstanceRole(
        c.req.valid("param").roleId,
        c.req.valid("json"),
        adminAuditRequest(c),
      ),
      200,
    ),
  )
  .openapi(deleteRoleRoute, async (c) =>
    c.json(
      await deleteInstanceRole(
        c.req.valid("param").roleId,
        adminAuditRequest(c),
      ),
      200,
    ),
  );

export default adminRoleRoutes;
