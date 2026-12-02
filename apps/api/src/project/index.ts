import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { requireWorkspaceEntitlement } from "../billing/controllers/require-entitlement";
import { requireEntitlement } from "../billing/require-entitlement-middleware";
import db from "../database";
import { projectTable } from "../database/schema";
import { publishEvent } from "../events";
import {
  apiRouter,
  type BaseVariables,
  createRoute,
  errorResponse,
  jsonResponse,
  z,
} from "../openapi";
import {
  assertProjectBackgroundKeyMatchesContext,
  createProjectBackgroundUploadUrl,
  deleteS3Object,
  getPrivateObject,
  isImageContentType,
  validateProjectBackgroundUploadInput,
} from "../storage/s3";
import { normalizeApiServerUrl } from "../utils/openapi-spec";
import {
  hasWorkspacePermission,
  requireWorkspacePermission,
} from "../utils/require-workspace-permission";
import { validateWorkspaceAccess } from "../utils/validate-workspace-access";
import { workspaceAccess } from "../utils/workspace-access-middleware";
import archiveProjectCtrl from "./controllers/archive-project";
import createProjectCtrl from "./controllers/create-project";
import deleteProjectCtrl from "./controllers/delete-project";
import getProjectCtrl from "./controllers/get-project";
import getProjectsCtrl from "./controllers/get-projects";
import moveProjectCtrl from "./controllers/move-project";
import reorderProjectsCtrl from "./controllers/reorder-projects";
import unarchiveProjectCtrl from "./controllers/unarchive-project";
import updateProjectCtrl from "./controllers/update-project";
import {
  movedProjectSchema,
  projectBackgroundFinalizeSchema,
  projectBackgroundUploadSchema,
  projectListSchema,
  projectSchema,
  toPublicProject,
} from "./response";
import {
  createProjectBody,
  finalizeProjectBackgroundBody,
  listProjectsQuery,
  moveProjectBody,
  projectParam,
  reorderProjectsBody,
  updateProjectBody,
  uploadProjectBackgroundBody,
  workspaceIdQuery,
} from "./schema";

const moveProjectRoute = createRoute({
  method: "put",
  path: "/{id}/move",
  operationId: "moveProject",
  tags: ["Projects"],
  summary: "Move a project to another workspace",
  description:
    "Moves a project, with its tasks, columns and other content, to another workspace the caller belongs to, and places it at the end of the destination's sidebar order. Assignees who are not members of the destination or cannot access the project there are unassigned, and an `unassigned` activity is recorded on each affected task. Restricted-member grants and per-user notification settings for the project are removed; a caller who is a restricted member of the destination is granted access. Task labels and assets move with the project, links to integrations of other projects are removed, and open real-time connections to the project are closed. Publishes `integration.sync_labels_changed`, `project.updated` and `project.moved` events, plus `task.bulk_unassigned` when tasks were unassigned. Requires the `project:update` and `project:delete` workspace permissions in the source, and the `project:create` and `workspace:manage_settings` permissions in the destination, whose plan must be active when billing is enabled. Remove task relationships to other projects before moving.",
  middleware: [
    workspaceAccess.fromProject(),
    requireWorkspacePermission({ project: ["update", "delete"] }),
  ] as const,
  request: {
    params: projectParam,
    body: {
      required: true,
      content: { "application/json": { schema: moveProjectBody } },
    },
  },
  responses: {
    200: jsonResponse("Project moved", movedProjectSchema),
    400: errorResponse(
      "Invalid body, or the destination is the project's current workspace",
    ),
    401: errorResponse("Unauthorized"),
    402: errorResponse(
      "The destination workspace's plan has expired (only when billing is enabled)",
    ),
    403: errorResponse(
      "No access to the project, or missing permission in the source or destination workspace",
    ),
    404: errorResponse(
      "Project not found in the source workspace, or destination workspace not found",
    ),
    409: errorResponse(
      "The destination already has a project with this key, tasks are related to tasks in other projects, a matching label deletion is still in progress, or the project was moved concurrently",
    ),
  },
});

const listProjectsRoute = createRoute({
  method: "get",
  operationId: "listProjects",
  path: "/",
  tags: ["Projects"],
  summary: "List projects",
  description:
    "Lists the projects in a workspace that the caller can access, in sidebar order (by `position`, then creation time, then ID), each with task statistics. Archived projects are left out unless `includeArchived` is `true`. The list is not paginated. Requires the `project:read` workspace permission.",
  middleware: [
    workspaceAccess.fromQuery(),
    requireWorkspacePermission({ project: ["read"] }),
  ] as const,
  request: { query: listProjectsQuery },
  responses: {
    200: jsonResponse("List of projects", projectListSchema),
    400: errorResponse("Workspace ID could not be determined"),
    403: errorResponse("Missing read permission"),
    404: errorResponse("Workspace not found"),
  },
});

const createProjectRoute = createRoute({
  method: "post",
  operationId: "createProject",
  path: "/",
  tags: ["Projects"],
  summary: "Create project",
  description:
    "Creates a project at the end of the workspace's sidebar order, with the default columns To Do, In Progress, In Review and Done (final). The key in `slug` becomes the prefix of its task identifiers. A caller who is a restricted member of the workspace is granted access to the new project. Requires the `project:create` workspace permission and, when billing is enabled, an active plan.",
  middleware: [
    workspaceAccess.fromBody(),
    requireWorkspacePermission({ project: ["create"] }),
    requireEntitlement,
  ] as const,
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: createProjectBody } },
    },
  },
  responses: {
    200: jsonResponse("The created project", projectSchema),
    400: errorResponse("Invalid body, or workspace ID could not be determined"),
    402: errorResponse(
      "The workspace's plan has expired (only when billing is enabled)",
    ),
    403: errorResponse("Missing `project:create` permission"),
    409: errorResponse(
      "Another project in the workspace, possibly archived, already uses this key",
    ),
    404: errorResponse("Workspace not found"),
  },
});

const getProjectRoute = createRoute({
  method: "get",
  operationId: "getProject",
  path: "/{id}",
  tags: ["Projects"],
  summary: "Get project",
  description:
    "Returns a project by ID, archived or not. Requires access to the project and the `project:read` workspace permission.",
  middleware: [
    workspaceAccess.fromProject(),
    requireWorkspacePermission({ project: ["read"] }),
  ] as const,
  request: { params: projectParam },
  responses: {
    200: jsonResponse("Project details", projectSchema),
    403: errorResponse("No access to the project, or missing read permission"),
    404: errorResponse("Project not found"),
  },
});

const reorderProjectsRoute = createRoute({
  method: "put",
  operationId: "reorderProjects",
  path: "/reorder",
  tags: ["Projects"],
  summary: "Reorder projects",
  description:
    "Sets the sidebar order of a workspace's projects. Positions in the body express relative order only: the listed projects fill the slots they held, in the requested order, projects left out (such as archived ones) keep their rank, and the whole workspace is renumbered from 0. Returns every project in the workspace that the caller can access, archived ones included, in the new order and without statistics. Requires the `project:update` workspace permission and access to every listed project.",
  middleware: [
    workspaceAccess.fromQuery(),
    requireWorkspacePermission({ project: ["update"] }),
  ] as const,
  request: {
    query: workspaceIdQuery,
    body: {
      required: true,
      content: { "application/json": { schema: reorderProjectsBody } },
    },
  },
  responses: {
    // Reorder returns the plain project rows, without the list route's
    // rollup statistics.
    200: jsonResponse("The reordered projects", z.array(projectSchema)),
    400: errorResponse(
      "Invalid body, duplicate project IDs, a project from another workspace, or workspace ID could not be determined",
    ),
    403: errorResponse(
      "Missing `project:update` permission, or no access to a listed project",
    ),
    404: errorResponse("Workspace not found"),
  },
});

const updateProjectRoute = createRoute({
  method: "put",
  operationId: "updateProject",
  path: "/{id}",
  tags: ["Projects"],
  summary: "Update project",
  description:
    "Replaces a project's name, icon, key, description and visibility, and optionally its `includeSubtasks` setting. Publishes a `project.updated` event. Requires access to the project and the `project:update` workspace permission, plus `project:share` when `isPublic` changes.",
  middleware: [
    workspaceAccess.fromProject(),
    requireWorkspacePermission({ project: ["update"] }),
  ] as const,
  request: {
    params: projectParam,
    body: {
      required: true,
      content: { "application/json": { schema: updateProjectBody } },
    },
  },
  responses: {
    200: jsonResponse("The updated project", projectSchema),
    400: errorResponse("Invalid body"),
    403: errorResponse(
      "No access to the project, missing `project:update`, or missing `project:share` when visibility changes",
    ),
    409: errorResponse(
      "Another project in the workspace, possibly archived, already uses the new key",
    ),
    404: errorResponse("Project not found"),
  },
});

const deleteProjectRoute = createRoute({
  method: "delete",
  operationId: "deleteProject",
  path: "/{id}",
  tags: ["Projects"],
  summary: "Delete project",
  description:
    "Permanently deletes a project with its tasks, columns and other content, and queues its stored files (task images and the background image) for removal. Returns the project as it was before deletion. Publishes a `subtask-parents.refresh` event so parent tasks in other projects update their subtask progress. Archive the project instead to keep its data. Requires access to the project and the `project:delete` workspace permission.",
  middleware: [
    workspaceAccess.fromProject(),
    requireWorkspacePermission({ project: ["delete"] }),
  ] as const,
  request: { params: projectParam },
  responses: {
    200: jsonResponse("The deleted project", projectSchema),
    403: errorResponse(
      "No access to the project, or missing project:delete permission",
    ),
    404: errorResponse("Project not found"),
  },
});

const archiveProjectRoute = createRoute({
  method: "put",
  operationId: "archiveProject",
  path: "/{id}/archive",
  tags: ["Projects"],
  summary: "Archive project",
  description:
    "Archives a project by setting `archivedAt` to the current time. Archived projects are left out of the default project list but keep all their data, and their key stays reserved in the workspace. Archiving an archived project resets `archivedAt`. Reverse it with the unarchive endpoint. Requires access to the project and the `project:update` workspace permission.",
  middleware: [
    workspaceAccess.fromProject(),
    requireWorkspacePermission({ project: ["update"] }),
  ] as const,
  request: { params: projectParam },
  responses: {
    200: jsonResponse("The archived project", projectSchema),
    403: errorResponse(
      "No access to the project, or missing project:update permission",
    ),
    404: errorResponse("Project not found"),
  },
});

const unarchiveProjectRoute = createRoute({
  method: "put",
  operationId: "unarchiveProject",
  path: "/{id}/unarchive",
  tags: ["Projects"],
  summary: "Unarchive project",
  description:
    "Unarchives a project by clearing `archivedAt`, which returns it to the default project list. Fails when another project in the workspace now uses the same key. Requires access to the project and the `project:update` workspace permission.",
  middleware: [
    workspaceAccess.fromProject(),
    requireWorkspacePermission({ project: ["update"] }),
  ] as const,
  request: { params: projectParam },
  responses: {
    200: jsonResponse("The restored project", projectSchema),
    403: errorResponse(
      "No access to the project, or missing project:update permission",
    ),
    409: errorResponse(
      "Another project in the workspace uses this project's key; change one of the keys first",
    ),
    404: errorResponse("Project not found"),
  },
});

const getProjectBackgroundRoute = createRoute({
  method: "get",
  operationId: "getProjectBackground",
  path: "/{id}/background",
  tags: ["Projects"],
  summary: "Download project background",
  description:
    "Downloads the project's board background image. The response carries an `ETag` and `Cache-Control: private, max-age=300, must-revalidate`; send the ETag in `If-None-Match` to get 304 while the image is unchanged. Requires access to the project and the `project:read` workspace permission.",
  middleware: [
    workspaceAccess.fromProject(),
    requireWorkspacePermission({ project: ["read"] }),
  ] as const,
  request: { params: projectParam },
  responses: {
    200: {
      description: "The project background image",
      content: {
        "image/*": { schema: { type: "string", format: "binary" } },
      },
    },
    304: {
      description:
        "Not modified: the `If-None-Match` header matches the current ETag",
    },
    403: errorResponse("No access to the project, or missing read permission"),
    404: errorResponse(
      "Project not found, or the project has no background image",
    ),
  },
});

const uploadProjectBackgroundRoute = createRoute({
  method: "put",
  operationId: "uploadProjectBackground",
  path: "/{id}/background-upload",
  tags: ["Projects"],
  summary: "Prepare project background upload",
  description:
    "Starts a background image upload. Returns a presigned URL for uploading the image straight to storage with PUT, plus the key and version to pass to the finalize endpoint. The URL expires after 300 seconds by default. The project does not change until the upload is finalized. Requires access to the project, the `project:update` workspace permission and, when billing is enabled, an active plan.",
  middleware: [
    workspaceAccess.fromProject(),
    requireWorkspacePermission({ project: ["update"] }),
    requireEntitlement,
  ] as const,
  request: {
    params: projectParam,
    body: {
      required: true,
      content: {
        "application/json": { schema: uploadProjectBackgroundBody },
      },
    },
  },
  responses: {
    200: jsonResponse(
      "Background image upload URL",
      projectBackgroundUploadSchema,
    ),
    400: errorResponse(
      "Missing or unsupported image content type, or a size that is not positive or exceeds the upload limit",
    ),
    402: errorResponse(
      "The workspace's plan has expired (only when billing is enabled)",
    ),
    403: errorResponse(
      "No access to the project, or missing `project:update` permission",
    ),
    404: errorResponse("Project not found"),
    503: errorResponse("Image storage is not configured"),
  },
});

const finalizeProjectBackgroundRoute = createRoute({
  method: "post",
  operationId: "finalizeProjectBackgroundUpload",
  path: "/{id}/background-upload/finalize",
  tags: ["Projects"],
  summary: "Finalize project background upload",
  description:
    "Sets an uploaded image as the project's board background and returns its API URL. The key must be the one issued for this project and version. The previous background image, if any, is deleted from storage. Publishes a `project.updated` event. Requires access to the project, the `project:update` workspace permission and, when billing is enabled, an active plan.",
  middleware: [
    workspaceAccess.fromProject(),
    requireWorkspacePermission({ project: ["update"] }),
    requireEntitlement,
  ] as const,
  request: {
    params: projectParam,
    body: {
      required: true,
      content: {
        "application/json": { schema: finalizeProjectBackgroundBody },
      },
    },
  },
  responses: {
    200: jsonResponse(
      "Finalized project background",
      projectBackgroundFinalizeSchema,
    ),
    400: errorResponse(
      "Unsupported content type, invalid size, or a key that does not match the project and version",
    ),
    402: errorResponse(
      "The workspace's plan has expired (only when billing is enabled)",
    ),
    403: errorResponse(
      "No access to the project, or missing `project:update` permission",
    ),
    404: errorResponse("Project not found"),
    500: errorResponse("Failed to save the project background"),
  },
});

const deleteProjectBackgroundRoute = createRoute({
  method: "delete",
  operationId: "deleteProjectBackground",
  path: "/{id}/background",
  tags: ["Projects"],
  summary: "Delete project background",
  description:
    "Removes the project's board background and deletes the image from storage. Succeeds even when no background is set. Publishes a `project.updated` event. Requires access to the project and the `project:update` workspace permission.",
  middleware: [
    workspaceAccess.fromProject(),
    requireWorkspacePermission({ project: ["update"] }),
  ] as const,
  request: { params: projectParam },
  responses: {
    204: { description: "Project background removed" },
    403: errorResponse(
      "No access to the project, or missing project:update permission",
    ),
    404: errorResponse("Project not found"),
  },
});

const project = apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(moveProjectRoute, async (c) => {
    const { id } = c.req.valid("param");
    const { workspaceId: targetWorkspaceId } = c.req.valid("json");
    const sourceWorkspaceId = c.get("workspaceId");
    const userId = c.get("userId");
    await validateWorkspaceAccess(
      userId,
      targetWorkspaceId,
      c.get("apiKey")?.id,
      { notFoundMessage: "Destination workspace not found" },
    );
    if (
      !(await hasWorkspacePermission(
        c,
        { project: ["create"], workspace: ["manage_settings"] },
        targetWorkspaceId,
      ))
    )
      throw new HTTPException(403, {
        message: "Insufficient permissions in the target workspace",
      });
    await requireWorkspaceEntitlement(targetWorkspaceId);
    return c.json(
      toPublicProject(
        await moveProjectCtrl(id, sourceWorkspaceId, targetWorkspaceId, userId),
      ),
      200,
    );
  })
  .openapi(listProjectsRoute, async (c) => {
    const workspaceId = c.get("workspaceId");
    const { includeArchived } = c.req.valid("query");
    const projects = await getProjectsCtrl(
      workspaceId,
      c.get("userId"),
      includeArchived === "true",
    );
    return c.json(projects.map(toPublicProject), 200);
  })
  .openapi(createProjectRoute, async (c) => {
    const { name, icon, slug } = c.req.valid("json");
    const workspaceId = c.get("workspaceId");
    const newProject = await createProjectCtrl(
      workspaceId,
      name,
      icon,
      slug,
      c.get("userId"),
    );
    return c.json(toPublicProject(newProject), 200);
  })
  .openapi(getProjectRoute, async (c) => {
    const { id } = c.req.valid("param");
    const workspaceId = c.get("workspaceId");
    const projectData = await getProjectCtrl(id, workspaceId);
    return c.json(toPublicProject(projectData), 200);
  })
  .openapi(getProjectBackgroundRoute, async (c) => {
    const { id } = c.req.valid("param");
    const [projectData] = await db
      .select({
        backgroundObjectKey: projectTable.backgroundObjectKey,
        backgroundMimeType: projectTable.backgroundMimeType,
        backgroundVersion: projectTable.backgroundVersion,
      })
      .from(projectTable)
      .where(eq(projectTable.id, id))
      .limit(1);

    if (!projectData?.backgroundObjectKey) {
      throw new HTTPException(404, {
        message: "Project background not found",
      });
    }

    try {
      const object = await getPrivateObject(projectData.backgroundObjectKey);
      const contentType = (
        object.contentType ||
        projectData.backgroundMimeType ||
        ""
      )
        .toLowerCase()
        .split(";")[0]
        ?.trim();

      if (!contentType || !isImageContentType(contentType)) {
        await (object.body as ReadableStream).cancel();
        throw new HTTPException(404, {
          message: "Project background not found",
        });
      }

      const etag = object.etag || `"${projectData.backgroundVersion}"`;
      const headers: Record<string, string> = {
        "Cache-Control": "private, max-age=300, must-revalidate",
        "Content-Type": contentType,
        ETag: etag,
        Vary: "Cookie, Authorization",
        "X-Content-Type-Options": "nosniff",
      };
      if (object.contentLength !== undefined) {
        headers["Content-Length"] = object.contentLength.toString();
      }
      if (object.lastModified) {
        headers["Last-Modified"] = object.lastModified.toUTCString();
      }

      if (c.req.header("If-None-Match") === etag) {
        await (object.body as ReadableStream).cancel();
        return new Response(null, { status: 304, headers });
      }

      return new Response(object.body as BodyInit, { headers });
    } catch (error) {
      if (error instanceof HTTPException) throw error;
      console.error("Failed to stream project background:", error);
      throw new HTTPException(404, {
        message: "Project background not found",
      });
    }
  })
  .openapi(reorderProjectsRoute, async (c) => {
    const workspaceId = c.get("workspaceId");
    const { projects } = c.req.valid("json");
    const reordered = await reorderProjectsCtrl(
      workspaceId,
      c.get("userId"),
      projects,
    );
    return c.json(reordered.map(toPublicProject), 200);
  })
  .openapi(updateProjectRoute, async (c) => {
    const { id } = c.req.valid("param");
    const { name, icon, slug, description, isPublic, includeSubtasks } =
      c.req.valid("json");
    const workspaceId = c.get("workspaceId");
    const updatedProject = await updateProjectCtrl(
      id,
      name,
      icon,
      slug,
      description,
      isPublic,
      workspaceId,
      await hasWorkspacePermission(c, { project: ["share"] }),
      includeSubtasks,
    );
    await publishEvent("project.updated", { projectId: id });
    return c.json(toPublicProject(updatedProject), 200);
  })
  .openapi(deleteProjectRoute, async (c) => {
    const { id } = c.req.valid("param");
    const workspaceId = c.get("workspaceId");
    const deletedProject = await deleteProjectCtrl(id, workspaceId);
    return c.json(toPublicProject(deletedProject), 200);
  })
  .openapi(archiveProjectRoute, async (c) => {
    const { id } = c.req.valid("param");
    const workspaceId = c.get("workspaceId");
    const archivedProject = await archiveProjectCtrl(id, workspaceId);
    return c.json(toPublicProject(archivedProject), 200);
  })
  .openapi(unarchiveProjectRoute, async (c) => {
    const { id } = c.req.valid("param");
    const workspaceId = c.get("workspaceId");
    const unarchivedProject = await unarchiveProjectCtrl(id, workspaceId);
    return c.json(toPublicProject(unarchivedProject), 200);
  })
  .openapi(uploadProjectBackgroundRoute, async (c) => {
    const { id } = c.req.valid("param");
    const { contentType, size } = c.req.valid("json");

    try {
      validateProjectBackgroundUploadInput(contentType, size);
    } catch (error) {
      throw new HTTPException(400, {
        message:
          error instanceof Error
            ? error.message
            : "Invalid image upload request",
      });
    }

    const [projectContext] = await db
      .select({
        projectId: projectTable.id,
        workspaceId: projectTable.workspaceId,
      })
      .from(projectTable)
      .where(eq(projectTable.id, id))
      .limit(1);

    if (!projectContext) {
      throw new HTTPException(404, { message: "Project not found" });
    }

    try {
      const upload = await createProjectBackgroundUploadUrl({
        workspaceId: projectContext.workspaceId,
        projectId: projectContext.projectId,
        contentType,
        size,
      });
      return c.json(upload, 200);
    } catch (error) {
      throw new HTTPException(503, {
        message:
          error instanceof Error
            ? error.message
            : "Image uploads are not configured",
      });
    }
  })
  .openapi(finalizeProjectBackgroundRoute, async (c) => {
    const { id } = c.req.valid("param");
    const { key, contentType, size, version } = c.req.valid("json");

    try {
      validateProjectBackgroundUploadInput(contentType, size);
    } catch (error) {
      throw new HTTPException(400, {
        message:
          error instanceof Error
            ? error.message
            : "Invalid image upload request",
      });
    }

    const [projectContext] = await db
      .select({
        projectId: projectTable.id,
        workspaceId: projectTable.workspaceId,
      })
      .from(projectTable)
      .where(eq(projectTable.id, id))
      .limit(1);

    if (!projectContext) {
      throw new HTTPException(404, { message: "Project not found" });
    }

    const normalizedKey = key.trim();
    if (
      !assertProjectBackgroundKeyMatchesContext(normalizedKey, {
        workspaceId: projectContext.workspaceId,
        projectId: projectContext.projectId,
        version,
      })
    ) {
      throw new HTTPException(400, {
        message: "Image upload key does not match the project context.",
      });
    }

    const [currentProject] = await db
      .select({ backgroundObjectKey: projectTable.backgroundObjectKey })
      .from(projectTable)
      .where(eq(projectTable.id, id))
      .limit(1);

    const [updatedProject] = await db
      .update(projectTable)
      .set({
        backgroundObjectKey: normalizedKey,
        backgroundMimeType: contentType,
        backgroundVersion: version,
      })
      .where(eq(projectTable.id, id))
      .returning({ id: projectTable.id });

    if (!updatedProject) {
      throw new HTTPException(500, { message: "Failed to save background" });
    }

    if (
      currentProject?.backgroundObjectKey &&
      currentProject.backgroundObjectKey !== normalizedKey
    ) {
      deleteS3Object(currentProject.backgroundObjectKey).catch((error) => {
        console.warn(`S3 cleanup error: ${error}`);
      });
    }

    await publishEvent("project.updated", { projectId: id });

    const apiBaseUrl = normalizeApiServerUrl(
      process.env.KANEO_API_URL || new URL(c.req.url).origin,
    );
    return c.json(
      {
        url: `${apiBaseUrl}/project/${updatedProject.id}/background?v=${encodeURIComponent(version)}`,
      },
      200,
    );
  })
  .openapi(deleteProjectBackgroundRoute, async (c) => {
    const { id } = c.req.valid("param");
    const [currentProject] = await db
      .select({ backgroundObjectKey: projectTable.backgroundObjectKey })
      .from(projectTable)
      .where(eq(projectTable.id, id))
      .limit(1);

    const [updatedProject] = await db
      .update(projectTable)
      .set({
        backgroundObjectKey: null,
        backgroundMimeType: null,
        backgroundVersion: null,
      })
      .where(eq(projectTable.id, id))
      .returning({ id: projectTable.id });

    if (updatedProject && currentProject?.backgroundObjectKey) {
      deleteS3Object(currentProject.backgroundObjectKey).catch(() => {});
    }

    if (updatedProject) {
      await publishEvent("project.updated", { projectId: id });
    }

    return c.body(null, 204);
  });

export default project;
