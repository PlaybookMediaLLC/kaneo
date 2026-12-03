import {
  WORKSPACE_CAPABILITY_NAMES,
  type WorkspaceCapability,
  workspaceCapabilities,
} from "@kaneo/permissions";
import { PROJECT_ACCESS_MODES } from "../project-access/project-access-mode";
import { responseTimestamp, z } from "../openapi";

export const workspaceSchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the workspace.",
      example: "cfklow33tpuxgpxko9nxqllg",
    }),
    name: z.string().openapi({
      description: "Display name of the workspace.",
      example: "Acme",
    }),
    slug: z.string().openapi({
      description:
        "URL-friendly identifier of the workspace, unique across the instance.",
      example: "acme",
    }),
    logo: z.string().nullable().openapi({
      description: "Logo of the workspace as stored. Null when none is set.",
      example: "https://example.com/acme-logo.png",
    }),
    description: z.string().nullable().openapi({
      description:
        "Description of the workspace. When the description is empty, a non-empty `description` value in the workspace metadata is used instead. Null when neither is set.",
      example: "Product and engineering work for Acme.",
    }),
    createdAt: responseTimestamp.openapi({
      description: "Time the workspace was created, in UTC.",
      example: "2026-03-14T09:00:00.000Z",
    }),
    role: z.string().nullable().openapi({
      description:
        "The caller's workspace role: a built-in role (owner, admin, member, viewer) or the name of a custom role defined in the workspace. Several roles are comma-separated, for example owner,viewer. Null when an instance admin views a workspace they are not a member of.",
      example: "owner",
    }),
  })
  .openapi("Workspace", {
    description:
      "A workspace, the top-level container for projects, members and settings, together with the caller's role in it.",
  });

export const workspaceListSchema = z.array(workspaceSchema);

export const workspaceMemberSchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the user.",
      example: "vpptt8t3d7ft91y45poatb3p",
    }),
    name: z.string().openapi({
      description: "Display name of the user.",
      example: "Jane Doe",
    }),
    email: z.string().openapi({
      description: "Email address of the user.",
      example: "jane@example.com",
    }),
    image: z.string().nullable().openapi({
      description:
        "URL of the user's profile picture: an uploaded avatar under `/api/user/avatar/{id}` or a URL from a sign-in provider. Null when none is set.",
      example: "/api/user/avatar/yodwh0iimi26g59fib7eqzer",
    }),
    role: z.string().openapi({
      description:
        "The member's workspace role: a built-in role (owner, admin, member, viewer) or the name of a custom role defined in the workspace. Several roles are comma-separated, for example owner,viewer.",
      example: "member",
    }),
  })
  .openapi("WorkspaceMember", {
    description: "A member of a workspace and their role in it.",
  });

export const workspaceMemberListSchema = z.array(workspaceMemberSchema);

export const memberProjectAccessSchema = z
  .object({
    userId: z.string().openapi({
      description: "ID of the member.",
      example: "dvbh5d4ue1zvi3duyefsoqma",
    }),
    projectAccess: z.enum(PROJECT_ACCESS_MODES).openapi({
      description:
        "Project access mode. `all` means the member can access every project in the workspace, including projects created later. `selected` means the member can access only the projects in `projectIds`.",
      example: "selected",
    }),
    projectIds: z.array(z.string()).openapi({
      description:
        "IDs of the projects the member can access when `projectAccess` is `selected`. Always empty when `projectAccess` is `all`.",
      example: ["cef5d6uaajgxwpe38vkp4khl"],
    }),
  })
  .openapi("MemberProjectAccess", {
    description:
      "Which projects of a workspace a member can access: every project, or a selected list.",
  });

export const memberProjectAccessListSchema = z
  .array(memberProjectAccessSchema)
  .openapi({
    description:
      "Members limited to selected projects. Members not listed can access every project. Project IDs only include projects the caller can access.",
  });

const capabilityPurposes: Record<WorkspaceCapability, string> = {
  readQuills: "read customer support data",
  createQuills: "create customer support records",
  updateQuills: "change customer support records",
  deleteQuills: "delete customer support records",
  manageQuillsSettings: "change customer support settings",
  viewQuillsRevenue:
    "see customer revenue, such as company MRR, in customer support",
  commentInternalQuills:
    "write internal notes and mentions in customer support",
  manageProjects: "create, change and delete projects",
  createProjects: "create projects",
  updateProjects: "change projects",
  shareProjects: "make projects public and manage project calendar feeds",
  deleteProjects: "delete projects",
  updateTasks: "change tasks",
  createTasks: "create tasks",
  deleteTasks: "delete tasks",
  assignTasks: "assign tasks",
  commentTasks: "comment on tasks",
  createLabels: "create labels",
  updateLabels: "change labels",
  deleteLabels: "delete labels",
  manageWorkspace: "change the workspace and its settings",
  manageSettings: "change workspace settings",
  deleteWorkspace: "delete the workspace",
  inviteUsers: "invite people to the workspace",
  manageTeam: "change and remove members",
  updateMembers: "change members, such as their project access",
  removeMembers: "remove members from the workspace",
  readRoles: "see the workspace's roles and their permissions",
  createRoles: "create custom roles",
  updateRoles: "change custom roles",
  deleteRoles: "delete custom roles",
  readSharedItems: "read the items shared with them",
  commentSharedItems: "comment on the items shared with them",
};

function describeCapability(name: WorkspaceCapability) {
  const statement: Record<string, readonly string[]> =
    workspaceCapabilities[name];
  const permissions = Object.entries(statement).flatMap(([resource, actions]) =>
    actions.map((action) => `\`${resource}:${action}\``),
  );
  const last = permissions.pop();
  const listed = permissions.length
    ? `${permissions.join(", ")} and ${last}`
    : last;
  return `Whether the caller can ${capabilityPurposes[name]}. True when the caller's roles grant ${listed}.`;
}

const capabilityShape = Object.fromEntries(
  WORKSPACE_CAPABILITY_NAMES.map((name) => [
    name,
    z
      .boolean()
      .openapi({ description: describeCapability(name), example: true }),
  ]),
) as Record<WorkspaceCapability, z.ZodBoolean>;

export const workspaceCapabilitiesSchema = z
  .object(capabilityShape)
  .openapi("WorkspaceCapabilities", {
    description:
      "Whether the caller's roles (and API key scope, if any) allow each named action in the workspace. Mirrors the checks the API enforces.",
  });
