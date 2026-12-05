import { and, desc, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../database";
import { oidcGroupRoleMappingTable } from "../database/schema";
import {
  apiRouter,
  type BaseVariables,
  createRoute,
  errorResponse,
  jsonResponse,
  responseTimestamp,
  z,
} from "../openapi";
import { requireWorkspacePermission } from "../utils/require-workspace-permission";
import { workspaceAccess } from "../utils/workspace-access-middleware";
import { isOwnerRole } from "./ownership-transfer-helpers";
import { workspaceIdParam } from "./schema";

const oidcMappingSchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the mapping.",
      example: "kz3m0x8q2v7d1c4b9n6w5r0t",
    }),
    workspaceId: z.string().openapi({
      description: "ID of the workspace the mapping belongs to.",
      example: "cfklow33tpuxgpxko9nxqllg",
    }),
    groupName: z.string().openapi({
      description:
        "Name of the OIDC group, as sent by the identity provider. Unique within the workspace.",
      example: "engineering",
    }),
    role: z.string().openapi({
      description:
        "Workspace role mapped to the group: a built-in role (owner, admin, member, viewer) or the name of a custom role, stored as given.",
      example: "admin",
    }),
    priority: z.number().int().openapi({
      description:
        "Priority of the mapping, from 0 to 1000. Mappings are listed from highest to lowest priority.",
      example: 10,
    }),
    createdAt: responseTimestamp.openapi({
      description: "Time the mapping was created, in UTC.",
      example: "2026-11-02T14:05:00.000Z",
    }),
    updatedAt: responseTimestamp.openapi({
      description: "Time the mapping was last changed, in UTC.",
      example: "2026-11-20T09:30:00.000Z",
    }),
  })
  .openapi("OidcGroupRoleMapping", {
    description:
      "A rule that maps an OIDC group from the identity provider to a workspace role.",
  });

const listMappingsRoute = createRoute({
  method: "get",
  operationId: "listWorkspaceOidcGroupMappings",
  path: "/{workspaceId}/oidc-group-mappings",
  tags: ["Workspaces"],
  summary: "List OIDC group-to-role mappings for this workspace",
  description:
    "Lists the workspace's OIDC group-to-role mappings, sorted by priority from highest to lowest. The list is not paginated. Requires the `workspace:read` workspace permission.",
  middleware: [
    workspaceAccess.fromParam("workspaceId"),
    requireWorkspacePermission({ workspace: ["read"] }),
  ] as const,
  request: { params: workspaceIdParam },
  responses: {
    200: jsonResponse(
      "OIDC group mappings",
      z.object({
        items: z.array(oidcMappingSchema).openapi({
          description:
            "The workspace's mappings, sorted by priority from highest to lowest.",
        }),
      }),
    ),
    403: errorResponse(
      "Missing the `workspace:read` permission, or the workspace is archived (code `WORKSPACE_ARCHIVED`)",
    ),
    404: errorResponse("Workspace not found or the caller is not a member"),
  },
});

const upsertMappingRoute = createRoute({
  method: "put",
  operationId: "upsertWorkspaceOidcGroupMapping",
  path: "/{workspaceId}/oidc-group-mappings",
  tags: ["Workspaces"],
  summary: "Create or update an OIDC group-to-role mapping for this workspace",
  description:
    "Creates a mapping for an OIDC group, or, when the workspace already has a mapping with exactly the same group name, replaces its role and priority. The role is stored as given and is not checked against the workspace's roles. Requires the `workspace:update` workspace permission.",
  middleware: [
    workspaceAccess.fromParam("workspaceId"),
    requireWorkspacePermission({ workspace: ["update"] }),
  ] as const,
  request: {
    params: workspaceIdParam,
    body: {
      content: {
        "application/json": {
          schema: z.object({
            groupName: z.string().trim().min(1).max(200).openapi({
              description:
                "Name of the OIDC group, as sent by the identity provider, from 1 to 200 characters after surrounding spaces are removed. Identifies the mapping to create or replace.",
              example: "engineering",
            }),
            role: z.string().trim().min(1).max(100).openapi({
              description:
                "Workspace role to map the group to, from 1 to 100 characters after surrounding spaces are removed: a built-in role (owner, admin, member, viewer) or the name of a custom role.",
              example: "admin",
            }),
            priority: z.number().int().min(0).max(1000).default(0).openapi({
              description:
                "Priority of the mapping, an integer from 0 to 1000. Defaults to 0.",
              example: 10,
            }),
          }),
        },
      },
      required: true,
    },
  },
  responses: {
    200: jsonResponse("Saved OIDC group mapping", oidcMappingSchema),
    400: errorResponse(
      "Invalid body, or an invalid role: owner and comma-separated roles cannot be mapped via OIDC",
    ),
    403: errorResponse(
      "Missing the `workspace:update` permission, or the workspace is archived (code `WORKSPACE_ARCHIVED`)",
    ),
    404: errorResponse("Workspace not found or the caller is not a member"),
  },
});

const deleteMappingRoute = createRoute({
  method: "delete",
  operationId: "deleteWorkspaceOidcGroupMapping",
  path: "/{workspaceId}/oidc-group-mappings/{mappingId}",
  tags: ["Workspaces"],
  summary: "Delete an OIDC group-to-role mapping",
  description:
    "Deletes one of the workspace's OIDC group-to-role mappings and returns its ID. Requires the `workspace:update` workspace permission.",
  middleware: [
    workspaceAccess.fromParam("workspaceId"),
    requireWorkspacePermission({ workspace: ["update"] }),
  ] as const,
  request: {
    params: workspaceIdParam.extend({
      mappingId: z.string().min(1).max(100).openapi({
        description: "ID of the mapping to delete.",
        example: "kz3m0x8q2v7d1c4b9n6w5r0t",
      }),
    }),
  },
  responses: {
    200: jsonResponse(
      "Deleted mapping ID",
      z.object({
        id: z.string().openapi({
          description: "ID of the deleted mapping.",
          example: "kz3m0x8q2v7d1c4b9n6w5r0t",
        }),
      }),
    ),
    403: errorResponse(
      "Missing the `workspace:update` permission, or the workspace is archived (code `WORKSPACE_ARCHIVED`)",
    ),
    404: errorResponse(
      "Mapping not found in this workspace, or workspace not found or the caller is not a member",
    ),
  },
});

const oidcMappingRoutes = apiRouter<BaseVariables>()
  .openapi(listMappingsRoute, async (c) => {
    const { workspaceId } = c.req.valid("param");
    const items = await db
      .select()
      .from(oidcGroupRoleMappingTable)
      .where(eq(oidcGroupRoleMappingTable.workspaceId, workspaceId))
      .orderBy(desc(oidcGroupRoleMappingTable.priority));
    return c.json({ items }, 200);
  })
  .openapi(upsertMappingRoute, async (c) => {
    const { workspaceId } = c.req.valid("param");
    const body = c.req.valid("json");
    const normalizedRole = body.role.trim();
    if (
      normalizedRole.includes(",") ||
      normalizedRole.toLowerCase() === "owner" ||
      isOwnerRole(normalizedRole)
    ) {
      throw new HTTPException(400, {
        message:
          "OIDC group mappings cannot assign the owner role or comma-separated roles",
      });
    }
    const [row] = await db
      .insert(oidcGroupRoleMappingTable)
      .values({
        workspaceId,
        groupName: body.groupName,
        role: normalizedRole,
        priority: body.priority,
      })
      .onConflictDoUpdate({
        target: [
          oidcGroupRoleMappingTable.workspaceId,
          oidcGroupRoleMappingTable.groupName,
        ],
        set: {
          role: normalizedRole,
          priority: body.priority,
          updatedAt: new Date(),
        },
      })
      .returning();
    return c.json(row!, 200);
  })
  .openapi(deleteMappingRoute, async (c) => {
    const { workspaceId, mappingId } = c.req.valid("param");
    const [deleted] = await db
      .delete(oidcGroupRoleMappingTable)
      .where(
        and(
          eq(oidcGroupRoleMappingTable.id, mappingId),
          eq(oidcGroupRoleMappingTable.workspaceId, workspaceId),
        ),
      )
      .returning({ id: oidcGroupRoleMappingTable.id });
    if (!deleted) {
      throw new HTTPException(404, { message: "Mapping not found" });
    }
    return c.json(deleted, 200);
  });

export default oidcMappingRoutes;
