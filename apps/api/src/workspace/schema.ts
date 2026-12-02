import { PROJECT_ACCESS_MODES } from "../project-access/project-access-mode";
import { z } from "../openapi";

export const workspaceIdParam = z.object({
  workspaceId: z.string().openapi({
    description: "ID of the workspace.",
    example: "cfklow33tpuxgpxko9nxqllg",
  }),
});

export const workspaceMemberParam = z.object({
  workspaceId: z.string().openapi({
    description: "ID of the workspace.",
    example: "cfklow33tpuxgpxko9nxqllg",
  }),
  userId: z.string().openapi({
    description: "ID of the member whose project access is changed.",
    example: "dvbh5d4ue1zvi3duyefsoqma",
  }),
});

export const workspaceMembersQuery = z.object({
  projectId: z.string().optional().openapi({
    description:
      "ID of a project in the workspace. When set, only members who can access this project are returned, for example to fill an assignee picker. When omitted, every member is returned.",
    example: "cef5d6uaajgxwpe38vkp4khl",
  }),
});

export const updateMemberProjectAccessBody = z.object({
  projectAccess: z.enum(PROJECT_ACCESS_MODES).openapi({
    description:
      "Project access mode. `all` gives access to every project in the workspace, including projects created later. `selected` limits the member to the projects in `projectIds`.",
    example: "selected",
  }),
  projectIds: z
    .array(z.string())
    .default([])
    .openapi({
      description:
        "IDs of the projects the member can access when `projectAccess` is `selected`. Duplicates are ignored. Every ID must be a project in this workspace that the caller can access. Ignored when `projectAccess` is `all`. Defaults to an empty list.",
      example: ["cef5d6uaajgxwpe38vkp4khl"],
    }),
});
