import { z } from "zod";
import { run } from "../../utils/mcp-result.js";
import {
  id,
  page,
  query,
  quillsPath,
  readOnly,
  workspaceId,
  type QuillsToolContext,
} from "./shared.js";

function registerGetContextTool({
  registerTool,
  client,
}: QuillsToolContext): void {
  registerTool(
    "quills_get_context",
    {
      ...readOnly,
      description:
        "Get the Albus workspace context (workspace name, slug, and your teammate principal ID). Useful to verify your connection and workspace access.",
      inputSchema: z.object({ workspaceId }),
    },
    async ({ workspaceId: ws }) =>
      run(() => client.json(quillsPath(ws, "/context"))),
  );
}

function registerListTeammatesTool({
  registerTool,
  client,
}: QuillsToolContext): void {
  registerTool(
    "quills_list_teammates",
    {
      ...readOnly,
      description:
        "List current workspace teammates and their Albus principal IDs and roles, sorted by display name. Use these principal IDs for conversation assignment and internal-note mentions.",
      inputSchema: z.object({
        workspaceId,
        search: z.string().trim().min(1).max(200).optional(),
        ...page,
      }),
    },
    async ({ workspaceId: ws, search, limit, offset }) =>
      run(() =>
        client.json(
          quillsPath(ws, `/principals${query({ search, limit, offset })}`),
        ),
      ),
  );
}

function registerListUsersTool({
  registerTool,
  client,
}: QuillsToolContext): void {
  registerTool(
    "quills_list_users",
    {
      ...readOnly,
      description:
        "List or search Albus customers (lifecycle='users') or engaged anonymous leads (lifecycle='leads') in a workspace.",
      inputSchema: z.object({
        workspaceId,
        search: z.string().trim().min(1).max(200).optional(),
        lifecycle: z.enum(["users", "leads"]).optional(),
        verified: z.boolean().optional(),
        segmentId: id("Segment").optional(),
        tagId: id("User tag").optional(),
        sort: z.enum(["newest", "oldest", "name", "most_active"]).optional(),
        ...page,
      }),
    },
    async ({ workspaceId: ws, ...filters }) =>
      run(() => client.json(quillsPath(ws, `/users${query(filters)}`))),
  );
}

function registerGetUserTool({
  registerTool,
  client,
}: QuillsToolContext): void {
  registerTool(
    "quills_get_user",
    {
      ...readOnly,
      description:
        "Get one Albus customer or lead by principal ID, including their company, segments, and tags.",
      inputSchema: z.object({
        workspaceId,
        principalId: id("Customer principal"),
      }),
    },
    async ({ workspaceId: ws, principalId }) =>
      run(() =>
        client.json(
          quillsPath(ws, `/users/${encodeURIComponent(principalId)}`),
        ),
      ),
  );
}

function registerFindUsersByEmailTool({
  registerTool,
  client,
}: QuillsToolContext): void {
  registerTool(
    "quills_find_users_by_email",
    {
      ...readOnly,
      description:
        "Find an Albus customer and any matching anonymous leads by email address (case-insensitive).",
      inputSchema: z.object({
        workspaceId,
        email: z.string().trim().toLowerCase().email().max(254),
      }),
    },
    async ({ workspaceId: ws, email }) =>
      run(() =>
        client.json(quillsPath(ws, `/users/by-email${query({ email })}`)),
      ),
  );
}

function registerFindUserByExternalIdTool({
  registerTool,
  client,
}: QuillsToolContext): void {
  registerTool(
    "quills_find_user_by_external_id",
    {
      ...readOnly,
      description:
        "Find an Albus customer by your host app's externalId (the signed sub of the widget). Returns their principal ID for proxy voting or post attribution.",
      inputSchema: z.object({
        workspaceId,
        externalId: z.string().trim().min(1).max(255),
      }),
    },
    async ({ workspaceId: ws, externalId }) =>
      run(() =>
        client.json(
          quillsPath(ws, `/users/by-external-id${query({ externalId })}`),
        ),
      ),
  );
}

function registerListCompaniesTool({
  registerTool,
  client,
}: QuillsToolContext): void {
  registerTool(
    "quills_list_companies",
    {
      ...readOnly,
      description:
        "List or search customer companies in an Albus workspace. Revenue (mrrCents) is null unless the caller has the quills:view_revenue permission.",
      inputSchema: z.object({
        workspaceId,
        search: z.string().trim().min(1).max(200).optional(),
        plan: z.string().trim().min(1).max(100).optional(),
        ...page,
      }),
    },
    async ({ workspaceId: ws, search, plan, limit, offset }) =>
      run(() =>
        client.json(
          quillsPath(ws, `/companies${query({ search, plan, limit, offset })}`),
        ),
      ),
  );
}

function registerGetCompanyTool({
  registerTool,
  client,
}: QuillsToolContext): void {
  registerTool(
    "quills_get_company",
    {
      ...readOnly,
      description:
        "Get one customer company by ID with its plan, member count, and custom attributes. Revenue (mrrCents) is null unless the caller has the quills:view_revenue permission.",
      inputSchema: z.object({
        workspaceId,
        companyId: id("Company"),
      }),
    },
    async ({ workspaceId: ws, companyId }) =>
      run(() =>
        client.json(
          quillsPath(ws, `/companies/${encodeURIComponent(companyId)}`),
        ),
      ),
  );
}

export function registerQuillsDirectoryTools(context: QuillsToolContext): void {
  registerGetContextTool(context);
  registerListTeammatesTool(context);
  registerListUsersTool(context);
  registerGetUserTool(context);
  registerFindUsersByEmailTool(context);
  registerFindUserByExternalIdTool(context);
  registerListCompaniesTool(context);
  registerGetCompanyTool(context);
}
