import {
  apiRouter,
  createRoute,
  errorResponse,
  jsonResponse,
} from "../openapi";
import { workspaceAccess } from "../utils/workspace-access-middleware";
import globalSearch from "./controllers/global-search";
import { requireSearchPermission } from "./require-search-permission";
import { searchResponseSchema } from "./response";
import { searchQuery } from "./schema";

const globalSearchRoute = createRoute({
  method: "get",
  operationId: "globalSearch",
  path: "/",
  tags: ["Search"],
  summary: "Global search",
  description:
    "Searches tasks, projects, workspaces, comments, and activities in one workspace with a case-insensitive substring match. Tasks, comments and activities only come from projects the caller can access. Results are ranked by relevance, then newest first, and returned as a single flat list cut to `limit`, each entry tagged with its `type`. There is no pagination. The permission needed depends on `type`: `project:read` for `projects`, `workspace:read` for `workspaces`, `project:read` and `task:read` for `tasks`, `comments` and `activities`, and all three for `all`.",
  middleware: [workspaceAccess.fromQuery(), requireSearchPermission] as const,
  request: { query: searchQuery },
  responses: {
    200: jsonResponse("Ranked search results", searchResponseSchema),
    400: errorResponse("Invalid query parameters, or `workspaceId` is missing"),
    403: errorResponse(
      "Missing a read permission the requested `type` needs, or the workspace is archived (code `WORKSPACE_ARCHIVED`)",
    ),
    404: errorResponse("Workspace not found or the caller is not a member"),
  },
});

const search = apiRouter().openapi(globalSearchRoute, async (c) => {
  const { q, type, workspaceId, projectId, limit, userEmail } =
    c.req.valid("query");

  return c.json(
    await globalSearch({
      query: q,
      userId: c.get("userId"),
      userEmail,
      type,
      workspaceId,
      projectId,
      limit,
    }),
    200,
  );
});

export default search;
