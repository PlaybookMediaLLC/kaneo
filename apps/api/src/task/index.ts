import { withVerifiedStorageObject } from "../storage/cleanup-queue";
import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { requireEntitlement } from "../billing/require-entitlement-middleware";
import db from "../database";
import {
  assetTable,
  projectTable,
  taskTable,
  workspaceTable,
} from "../database/schema";
import {
  apiRouter,
  type BaseVariables,
  createRoute,
  errorResponse,
  jsonResponse,
  z,
} from "../openapi";
import {
  assertTaskImageKeyMatchesContext,
  createTaskImageUploadUrl,
  InvalidUploadedAssetError,
  isImageContentType,
  validateTaskAssetUploadInput,
  verifyTaskAssetUpload,
} from "../storage/s3";
import { boundedRequestBody } from "../utils/bounded-request-body";
import { normalizeApiServerUrl } from "../utils/openapi-spec";
import {
  hasWorkspacePermission,
  requireWorkspacePermission,
} from "../utils/require-workspace-permission";
import {
  requireTaskImageUploadPermission,
  requireTaskReadOrShared,
} from "../utils/task-share-access";
import {
  validateAndParseDate,
  validateDateRange,
} from "../utils/validate-dates";
import { workspaceAccess } from "../utils/workspace-access-middleware";
import bulkUpdateTasks from "./controllers/bulk-update-tasks";
import createTask from "./controllers/create-task";
import deleteTask from "./controllers/delete-task";
import duplicateTask from "./controllers/duplicate-task";
import exportTasks from "./controllers/export-tasks";
import getAssignedTasks from "./controllers/get-assigned-tasks";
import getTaskByTicketId from "./controllers/get-task-by-ticket-id";
import getTask from "./controllers/get-task";
import getTasks from "./controllers/get-tasks";
import importTasks from "./controllers/import-tasks";
import moveTask from "./controllers/move-task";
import { patchTask } from "./controllers/patch-task";
import reorderTasks from "./controllers/reorder-tasks";
import {
  stageTaskAssetUpload,
  finalizeStagedTaskAsset,
} from "./controllers/stage-task-asset";
import {
  requireBulkTaskEntitlement,
  requireBulkTaskPermission,
  requireTaskAssigneePermission,
  requireTaskRecurrencePermission,
} from "./controllers/require-task-permission";
import updateTask from "./controllers/update-task";
import updateTaskAssignee from "./controllers/update-task-assignee";
import updateTaskDescription from "./controllers/update-task-description";
import updateTaskDueDate from "./controllers/update-task-due-date";
import updateTaskPriority from "./controllers/update-task-priority";
import updateTaskRecurrence from "./controllers/update-task-recurrence";
import updateTaskStatus from "./controllers/update-task-status";
import updateTaskTitle from "./controllers/update-task-title";
import {
  getDeferredDescriptionMatches,
  getDescriptionPage,
} from "./description-pages";
import "./recurrence/subscribe";
import { taskShareRoutes } from "./shares";
import {
  assignedTasksSchema,
  boardSchema,
  bulkResultSchema,
  descriptionMatchesSchema,
  descriptionPageSchema,
  finalizedAssetSchema,
  imageUploadSchema,
  moveTaskResultSchema,
  taskByTicketIdSchema,
  taskExportSchema,
  taskImportResultSchema,
  taskSchema,
  taskWithAssigneeSchema,
} from "./response";
import {
  assignedTasksQuery,
  bulkUpdateBody,
  createTaskBody,
  descriptionMatchesQuery,
  descriptionPageQuery,
  duplicateTaskBody,
  finalizeImageUploadBody,
  imageUploadBody,
  stagedImageUploadBody,
  finalizeStagedImageUploadBody,
  importTasksBody,
  listTasksQuery,
  moveTaskBody,
  patchTaskBody,
  projectIdParam,
  reorderTasksBody,
  taskParam,
  ticketIdParam,
  ticketIdQuery,
  updateAssigneeBody,
  updateDescriptionBody,
  updateDueDateBody,
  updatePriorityBody,
  updateRecurrenceBody,
  updateStatusBody,
  updateTaskBody,
  updateTitleBody,
} from "./schema";

const listAssignedTasksRoute = createRoute({
  method: "get",
  operationId: "listAssignedTasks",
  path: "/assigned",
  tags: ["Tasks"],
  summary: "List my assigned tasks",
  description:
    "Lists the open tasks assigned to the caller across a workspace's active projects. Tasks in a final column and archived tasks are excluded. Ordered by due date (undated last), then priority (highest first). At most 100 tasks are returned; `total` counts all of them. Set `countOnly=true` to return just that total without loading task rows or labels. Requires the `project:read` and `task:read` workspace permissions.",
  middleware: [
    workspaceAccess.fromQuery(),
    requireWorkspacePermission({ project: ["read"], task: ["read"] }),
  ] as const,
  request: { query: assignedTasksQuery },
  responses: {
    200: jsonResponse("Open tasks assigned to the caller", assignedTasksSchema),
    400: errorResponse("Invalid workspace ID or query parameters"),
    403: errorResponse("Missing project:read or task:read permission"),
    404: errorResponse("Workspace not found"),
  },
});

const listTasksRoute = createRoute({
  method: "get",
  operationId: "listTasks",
  path: "/tasks/{projectId}",
  tags: ["Tasks"],
  summary: "List tasks",
  description:
    "Returns a project's board: its columns, each with the tasks in it, plus the archived and planned buckets. Responses always contain at most 100 tasks (50 by default). Continue through pagination.totalPages for the whole board, and for each task page follow relatedPage through pagination.relatedTotalPages for all labels, links and column metadata. Filters and sorting apply before pagination. Descriptions larger than 64 KiB are omitted with descriptionDeferred=true; read the task detail or description pages for full text. Requires access to the project and the `project:read` and `task:read` workspace permissions.",
  middleware: [
    workspaceAccess.fromProject("projectId"),
    requireWorkspacePermission({ project: ["read"], task: ["read"] }),
  ] as const,
  request: { params: projectIdParam, query: listTasksQuery },
  responses: {
    200: jsonResponse("The project board", boardSchema),
    503: errorResponse("Task list request took too long; retry later"),
    403: errorResponse("No access to the project, or missing read permission"),
    404: errorResponse("Project not found"),
  },
});

const bulkUpdateTasksRoute = createRoute({
  method: "patch",
  operationId: "bulkUpdateTasks",
  path: "/bulk",
  tags: ["Tasks"],
  summary: "Bulk update tasks",
  description:
    "Applies one operation to many tasks at once. Every task must be in the same workspace, and the caller must be a member of it and able to access the tasks' projects. The permission depends on `operation`: `task:update` for status, priority and due date, `task:assign` for `updateAssignee`, `task:delete` for `delete`, and `label:update` for `addLabel` and `removeLabel`. Changes are applied together or not at all. Publishes the matching event for each changed task, such as `task.status_changed`, `task.priority_changed`, `task.deleted` or `task.label_assigned`. Returns 402 when the workspace's plan has expired, except for `delete`, `addLabel` and `removeLabel`.",
  middleware: [
    workspaceAccess.fromTasks(),
    requireBulkTaskPermission,
    requireBulkTaskEntitlement,
  ] as const,
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: bulkUpdateBody } },
    },
  },
  responses: {
    200: jsonResponse("Bulk operation result", bulkResultSchema),
    400: errorResponse(
      "Invalid body, missing `value` for an operation that needs one, invalid status or priority, or the tasks span more than one workspace",
    ),
    403: errorResponse(
      "No access to the project, not a workspace member, missing the permission the operation needs, or the assignee cannot be assigned",
    ),
    404: errorResponse("None of the tasks exist, or the label was not found"),
    409: errorResponse(
      "Tasks changed projects, the confirmed selection or workflow changed, or labels changed concurrently. Retry the operation. If a label is being deleted, finish its deletion before assigning it again",
    ),
  },
});

const stagedUploadRoute = createRoute({
  method: "post",
  operationId: "stageTaskAssetUpload",
  path: "/draft-upload/{projectId}",
  tags: ["Tasks"],
  summary: "Stage a task attachment",
  description:
    "Returns a presigned URL for uploading a file for a task that does not exist yet, such as an image pasted into a new task's description. PUT the bytes to `uploadUrl`, call the finalize route, then pass the asset ID in `draftAssetIds` when creating the task. Staged assets are private to the uploader and expire after 24 hours if no task claims them. Requires the `task:create` workspace permission. Returns 402 when the workspace's plan has expired.",
  middleware: [
    workspaceAccess.fromProject("projectId"),
    requireWorkspacePermission({ task: ["create"] }),
    requireEntitlement,
  ] as const,
  request: {
    params: projectIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: stagedImageUploadBody } },
    },
  },
  responses: {
    200: jsonResponse("Presigned upload", imageUploadSchema),
    400: errorResponse(
      "Missing content type, or a size that is not a positive integer or is above the upload limit",
    ),
    403: errorResponse("Missing task:create permission"),
    404: errorResponse("Project not found"),
    503: errorResponse("Image uploads are not configured on this instance"),
  },
});
const finalizeStagedUploadRoute = createRoute({
  method: "post",
  operationId: "finalizeStagedTaskAsset",
  path: "/draft-upload/{projectId}/finalize",
  tags: ["Tasks"],
  summary: "Finalize a staged task attachment",
  description:
    "Confirms a staged upload after its bytes were PUT to the presigned URL, checks the stored object's type and size, and returns the asset ID to pass in `draftAssetIds` when creating the task. Only the user who staged the upload can finalize it. Requires the `task:create` workspace permission. Returns 402 when the workspace's plan has expired.",
  middleware: [
    workspaceAccess.fromProject("projectId"),
    requireWorkspacePermission({ task: ["create"] }),
    requireEntitlement,
  ] as const,
  request: {
    params: projectIdParam,
    body: {
      required: true,
      content: {
        "application/json": { schema: finalizeStagedImageUploadBody },
      },
    },
  },
  responses: {
    200: jsonResponse("Staged attachment", finalizedAssetSchema),
    400: errorResponse(
      "Invalid upload, or the stored object does not match the declared type or size",
    ),
    403: errorResponse("Missing task:create permission"),
    404: errorResponse("Project not found"),
    409: errorResponse(
      "The upload was not staged by the caller in this project, or is already attached to a task",
    ),
    503: errorResponse("The stored object could not be verified"),
  },
});

const reorderTasksRoute = createRoute({
  method: "post",
  operationId: "reorderTasks",
  path: "/reorder",
  tags: ["Tasks"],
  summary: "Reorder or move cards",
  description:
    "Atomically updates positions, and optionally columns, for cards in one project. Other task fields are preserved. Each array is limited to 10,000 entries. Send `expectedTasks` with the complete previous contents of the affected columns to get 409 instead of overwriting a concurrent change. Publishes `tasks.reordered`, plus `task.status_changed` for each card that changed column. Requires the `task:update` workspace permission. Returns 402 when the workspace's plan has expired.",
  middleware: [
    boundedRequestBody(2 * 1024 * 1024),
    workspaceAccess.fromProject("projectId"),
    requireWorkspacePermission({ task: ["update"] }),
    requireEntitlement,
  ] as const,
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: reorderTasksBody } },
    },
  },
  responses: {
    200: jsonResponse(
      "Updated card positions and statuses",
      z
        .object({
          id: z.string().openapi({
            description: "ID of the task.",
            example: "bkh59p9dpz3efjy7e59v55jd",
          }),
          position: z.number().openapi({
            description: "Saved position within the column.",
            example: 1,
          }),
          status: z.string().openapi({
            description: "Saved column slug of the task.",
            example: "in-progress",
          }),
        })
        .array(),
    ),
    400: errorResponse(
      "Duplicate task IDs, a position out of range, or a status that is not a column of the project",
    ),
    403: errorResponse("Missing task:update permission"),
    404: errorResponse(
      "Project not found, or tasks do not belong to the project",
    ),
    413: errorResponse("Request body exceeds 2 MiB"),
    409: errorResponse(
      "Board changed, task moved, or the requested status matches more than one destination",
    ),
  },
});
const createTaskRoute = createRoute({
  method: "post",
  operationId: "createTask",
  path: "/{projectId}",
  tags: ["Tasks"],
  summary: "Create task",
  description:
    "Creates a task in a project. It gets the project's next ticket number and is placed at the end of the column named by `status`. Required custom fields must have a value or a default, and an assignee must be able to access the project. Staged images listed in `draftAssetIds` and referenced in the description are attached to the task. Publishes `task.created`. Requires access to the project and the `task:create` workspace permission. Returns 402 when the workspace's plan has expired.",
  middleware: [
    workspaceAccess.fromProject("projectId"),
    requireWorkspacePermission({ task: ["create"] }),
    requireEntitlement,
  ] as const,
  request: {
    params: projectIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: createTaskBody } },
    },
  },
  responses: {
    200: jsonResponse("The created task", taskSchema),
    400: errorResponse(
      "Invalid body or date, start date after due date, unknown status, a custom field value that is missing, hidden or invalid, unavailable staged uploads, or a repeating task in a final column",
    ),
    403: errorResponse(
      "No access to the project, missing task:create permission, or the assignee is not a workspace member or cannot access the project",
    ),
    404: errorResponse("Project not found"),
  },
});

const duplicateTaskRoute = createRoute({
  method: "post",
  path: "/duplicate/{id}",
  operationId: "duplicateTask",
  tags: ["Tasks"],
  summary: "Duplicate a task",
  description:
    "Creates a copy of a task in the same project and column, placed at the end of the column with the project's next ticket number. The copy keeps the description (with its attachments copied in storage), priority, dates, assignee, custom field values and labels, and stays a subtask of the same parent tasks in projects the caller can access. Comments, time entries, subtasks and the repeat rule are not copied. An assignee who can no longer access the project is dropped, and required custom fields without a value take their current default. Publishes `task.created`, plus `task-relation.created` for each copied parent link. Requires access to the task's project and the `task:create` workspace permission, plus `task:update` when there are parent links to copy. Returns 402 when the workspace's plan has expired.",
  middleware: [
    workspaceAccess.fromTask(),
    requireWorkspacePermission({ task: ["create"] }),
    requireEntitlement,
  ] as const,
  request: {
    params: taskParam,
    body: {
      required: true,
      content: { "application/json": { schema: duplicateTaskBody } },
    },
  },
  responses: {
    200: jsonResponse("The duplicated task", taskSchema),
    400: errorResponse(
      "Invalid body, the task's status is no longer valid in the project, or a required custom field has no value or default",
    ),
    401: errorResponse("Not signed in"),
    403: errorResponse(
      "No access to the project, missing task:create, missing task:update when copying parent links, or the assignee is no longer a workspace member",
    ),
    404: errorResponse("Task or project not found"),
    409: errorResponse("Task column has reached its capacity"),
    503: errorResponse("The task's attachments could not be copied in storage"),
  },
});

const getTaskRoute = createRoute({
  method: "get",
  operationId: "getTask",
  path: "/{id}",
  tags: ["Tasks"],
  summary: "Get task",
  description:
    "Returns a task by ID with its assignee's name, column and workspace. With `view=board` it returns the compact card instead: a description above 64 KiB is omitted with `descriptionDeferred` set, `workspaceId` is left out, and the task's subtask progress and that of its parents in the same project are added. Requires access to the task's project and the `task:read` workspace permission.",
  middleware: [
    workspaceAccess.fromSharedTask(),
    requireTaskReadOrShared(),
  ] as const,
  request: {
    params: taskParam,
    query: z.object({
      view: z.enum(["detail", "board"]).optional().openapi({
        description:
          "Response shape. `detail` (the default) returns the full description and `workspaceId`; `board` omits descriptions above 64 KiB and adds `subtaskCounts` and `parentSubtaskCounts`.",
        example: "detail",
      }),
    }),
  },
  responses: {
    200: jsonResponse("Task details", taskWithAssigneeSchema),
    403: errorResponse("No access to the project, or missing read permission"),
    404: errorResponse("Task not found"),
  },
});

const getTaskByTicketIdRoute = createRoute({
  method: "get",
  operationId: "getTaskByTicketId",
  path: "/by-ticket-id/{ticketId}",
  tags: ["Tasks"],
  summary: "Get task by ticket ID",
  description:
    "Returns a task by its ticket ID, such as KAN-12: the project key, matched case-insensitively, and the task number. Only tasks in active workspaces where the caller holds the `task:read` permission (within the API key's scope, when one is used) and in projects the caller can access are considered. A match in an active project takes precedence, then the most recently archived project. If the ticket ID still matches more than one accessible task, narrow the lookup to a workspace with `workspaceId` or `workspaceSlug`, or to a single project with `projectId`. The response is the task's detail view plus the workspace that owns it.",
  request: { params: ticketIdParam, query: ticketIdQuery },
  responses: {
    200: jsonResponse("Task details", taskByTicketIdSchema),
    400: errorResponse(
      "Invalid ticket ID, or a task number outside 1 to 2147483647",
    ),
    404: errorResponse("No accessible task has this ticket ID"),
    409: errorResponse("Ticket ID matches multiple accessible tasks"),
  },
});

const moveTaskRoute = createRoute({
  method: "put",
  operationId: "moveTask",
  path: "/move/{id}",
  tags: ["Tasks"],
  summary: "Move task",
  description:
    "Moves a task to another project in the same workspace. The task gets the destination project's next ticket number and goes to the end of the column named by `destinationStatus`, else the column with the slug of its current status, else the first column. An assignee who cannot access the destination project is unassigned, links from integrations not connected to the destination project are removed, and the task's attachments move with it. Moving a repeating task into a final column creates its next occurrence. Publishes `task.moved`. Requires access to both projects and the `task:update` workspace permission. Returns 402 when the workspace's plan has expired.",
  middleware: [
    workspaceAccess.fromTask(),
    requireWorkspacePermission({ task: ["update"] }),
    requireEntitlement,
  ] as const,
  request: {
    params: taskParam,
    body: {
      required: true,
      content: { "application/json": { schema: moveTaskBody } },
    },
  },
  responses: {
    200: jsonResponse(
      "The moved task, with both project ids",
      moveTaskResultSchema,
    ),
    400: errorResponse(
      "Invalid body, the task is already in that project, the destination project has no columns, or `destinationStatus` is not one of its columns",
    ),
    403: errorResponse(
      "No access to the source or destination project, or missing task:update permission",
    ),
    404: errorResponse(
      "Task not found, or the destination project is not in the task's workspace",
    ),
    409: errorResponse(
      "Concurrent move or GitHub issue synchronization. Retry the move shortly.",
    ),
  },
});

const updateTaskRoute = createRoute({
  method: "put",
  operationId: "updateTask",
  path: "/{id}",
  tags: ["Tasks"],
  summary: "Update task",
  description:
    "Replaces a task's title, status, dates, priority, position and assignee, and its description when one is sent. Omitted dates are cleared and an omitted `userId` unassigns the task. `projectId` must be the task's current project; use the move route to change projects. Records a title change in the task's activity, resets due-date reminders when the due date changes, notifies users newly mentioned in the description, and publishes `task.updated` plus an event for each changed field, such as `task.status_changed`, `task.title_changed`, `task.priority_changed`, `task.assignee_changed`, `task.unassigned`, `task.due_date_changed` or `task.description_changed`. Moving a repeating task into a final column creates its next occurrence. A returned description above 64 KiB is null with `descriptionDeferred` set. Use the single-field routes or PATCH for narrower edits. Requires access to the task's project and the `task:update` workspace permission, plus `task:assign` when the assignee changes. Returns 402 when the workspace's plan has expired.",
  middleware: [
    workspaceAccess.fromTask(),
    requireWorkspacePermission({ task: ["update"] }),
    requireTaskAssigneePermission,
    requireEntitlement,
  ] as const,
  request: {
    params: taskParam,
    body: {
      required: true,
      content: { "application/json": { schema: updateTaskBody } },
    },
  },
  responses: {
    200: jsonResponse("The updated task", taskSchema),
    400: errorResponse(
      "Invalid body or date, start date after due date, unknown status, a position out of range, or `projectId` is not the task's project",
    ),
    403: errorResponse(
      "No access to the project, missing task:update or task:assign permission, or the assignee is not a workspace member or cannot access the project",
    ),
    404: errorResponse("Task not found"),
    409: errorResponse(
      "Task moved or changed order, or the status matches multiple destinations",
    ),
  },
});

const patchTaskRoute = createRoute({
  method: "patch",
  operationId: "patchTask",
  path: "/{id}",
  tags: ["Tasks"],
  summary: "Update selected task fields",
  description:
    "Updates only the fields sent, applying them together; omitted fields keep their values. Send null to clear the description, a date or the assignee. At least one field is required, and the start date must not end up after the due date. When a request updates only dates and the description exceeds 64 KiB, the response returns `description: null` and `descriptionDeferred: true`. The full text remains available from the task detail or description pages. Records a title change in the task's activity, resets due-date reminders when the due date changes, notifies users newly mentioned in the description, and publishes `task.updated` plus an event for each changed field, such as `task.status_changed` or `task.assignee_changed`. Moving a repeating task into a final column creates its next occurrence. Requires access to the task's project and the `task:update` workspace permission, plus `task:assign` whenever `userId` is sent. Returns 402 when the workspace's plan has expired.",
  middleware: [
    workspaceAccess.fromTask(),
    requireWorkspacePermission({ task: ["update"] }),
    requireEntitlement,
  ] as const,
  request: {
    params: taskParam,
    body: {
      required: true,
      content: { "application/json": { schema: patchTaskBody } },
    },
  },
  responses: {
    200: jsonResponse("The updated task", taskSchema),
    400: errorResponse(
      "Invalid body, no fields sent, an invalid date, start date after due date, or unknown status",
    ),
    403: errorResponse(
      "No project access, missing task:update or task:assign permission, or the assignee is not a workspace member or cannot access the project",
    ),
    404: errorResponse("Task not found"),
    409: errorResponse(
      "Task changed projects or the status matches multiple destinations",
    ),
  },
});

const exportTasksRoute = createRoute({
  method: "get",
  operationId: "exportTasks",
  path: "/export/{projectId}",
  tags: ["Tasks"],
  summary: "Export tasks",
  description:
    "Returns a project's tasks as a JSON document: the project's name, key and description, and every task, ordered by position, with its title, description, status, priority, dates, assignee ID and label names and colors. The `tasks` array can be sent to the import route. Requires access to the project and the `project:read` and `task:read` workspace permissions.",
  middleware: [
    workspaceAccess.fromProject("projectId"),
    requireWorkspacePermission({ project: ["read"], task: ["read"] }),
  ] as const,
  request: { params: projectIdParam },
  responses: {
    200: jsonResponse("The exported project and tasks", taskExportSchema),
    403: errorResponse("No access to the project, or missing read permission"),
    404: errorResponse("Project not found"),
  },
});

const importTasksRoute = createRoute({
  method: "post",
  operationId: "importTasks",
  path: "/import/{projectId}",
  tags: ["Tasks"],
  summary: "Import tasks",
  description:
    "Creates tasks in a project from a list, such as the `tasks` of an export. Each task is created on its own at the end of its column with the project's next ticket number, so a partial import still returns 200 with a per-task outcome. A status is matched by column slug, then by column name; an unknown status becomes `planned` and an unknown priority `no-priority`, each with a warning. An assignee can be given by user ID or email and must be a workspace member with access to the project, otherwise that task fails. Labels are ignored. Publishes `task.created` for each created task. Requires access to the project and the `task:create` workspace permission. Returns 402 when the workspace's plan has expired.",
  middleware: [
    workspaceAccess.fromProject("projectId"),
    requireWorkspacePermission({ task: ["create"] }),
    requireEntitlement,
  ] as const,
  request: {
    params: projectIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: importTasksBody } },
    },
  },
  responses: {
    200: jsonResponse("Per-task import outcome", taskImportResultSchema),
    400: errorResponse("Invalid body"),
    403: errorResponse(
      "No access to the project, or missing task:create permission",
    ),
    404: errorResponse("Project not found"),
  },
});

const deleteTaskRoute = createRoute({
  method: "delete",
  operationId: "deleteTask",
  path: "/{id}",
  tags: ["Tasks"],
  summary: "Delete task",
  description:
    "Permanently deletes a task with its comments, activity, labels, time entries, external links, custom field values and relations, and queues its stored attachments for removal. Its subtasks are kept; only the links to them are removed. Returns the task as it was before deletion. Publishes `task.deleted`, plus `task-relation.deleted` for each relation the task had. Requires access to the task's project and the `task:delete` workspace permission.",
  middleware: [
    workspaceAccess.fromTask(),
    requireWorkspacePermission({ task: ["delete"] }),
  ] as const,
  request: { params: taskParam },
  responses: {
    200: jsonResponse("The deleted task", taskSchema),
    409: errorResponse("Task changed projects; retry the operation"),
    403: errorResponse(
      "No access to the project, or missing task:delete permission",
    ),
    404: errorResponse("Task not found"),
  },
});

const updateTaskStatusRoute = createRoute({
  method: "put",
  operationId: "updateTaskStatus",
  path: "/status/{id}",
  tags: ["Tasks"],
  summary: "Update task status",
  description:
    "Moves a task to another column of its project, or to `planned` or `archived`, keeping its position value. Publishes `task.status_changed` when the status changes. Moving a repeating task into a final column creates its next occurrence. Requires access to the task's project and the `task:update` workspace permission. Returns 402 when the workspace's plan has expired.",
  middleware: [
    workspaceAccess.fromTask(),
    requireWorkspacePermission({ task: ["update"] }),
    requireEntitlement,
  ] as const,
  request: {
    params: taskParam,
    body: {
      required: true,
      content: { "application/json": { schema: updateStatusBody } },
    },
  },
  responses: {
    200: jsonResponse("The updated task", taskSchema),
    400: errorResponse(
      "Invalid body, or a status that is not a column of the project",
    ),
    403: errorResponse(
      "No access to the project, or missing task:update permission",
    ),
    404: errorResponse("Task not found"),
    409: errorResponse("The status matches multiple destinations"),
  },
});

const updateTaskPriorityRoute = createRoute({
  method: "put",
  operationId: "updateTaskPriority",
  path: "/priority/{id}",
  tags: ["Tasks"],
  summary: "Update task priority",
  description:
    "Sets a task's priority. Publishes `task.priority_changed` when it changes. Requires access to the task's project and the `task:update` workspace permission. Returns 402 when the workspace's plan has expired.",
  middleware: [
    workspaceAccess.fromTask(),
    requireWorkspacePermission({ task: ["update"] }),
    requireEntitlement,
  ] as const,
  request: {
    params: taskParam,
    body: {
      required: true,
      content: { "application/json": { schema: updatePriorityBody } },
    },
  },
  responses: {
    200: jsonResponse("The updated task", taskSchema),
    400: errorResponse("Invalid priority"),
    403: errorResponse(
      "No access to the project, or missing task:update permission",
    ),
    404: errorResponse("Task not found"),
  },
});

const updateTaskAssigneeRoute = createRoute({
  method: "put",
  operationId: "updateTaskAssignee",
  path: "/assignee/{id}",
  tags: ["Tasks"],
  summary: "Update task assignee",
  description:
    "Assigns a task to a workspace member with access to the project, or unassigns it when `userId` is null or empty. Sending the current assignee changes nothing. Publishes `task.assignee_changed` or `task.unassigned` when the assignee changes. Requires access to the task's project and the `task:assign` workspace permission. Returns 402 when the workspace's plan has expired.",
  middleware: [
    workspaceAccess.fromTask(),
    requireWorkspacePermission({ task: ["assign"] }),
    requireEntitlement,
  ] as const,
  request: {
    params: taskParam,
    body: {
      required: true,
      content: { "application/json": { schema: updateAssigneeBody } },
    },
  },
  responses: {
    200: jsonResponse("The updated task", taskSchema),
    400: errorResponse("Invalid body"),
    403: errorResponse(
      "No access to the project, missing task:assign permission, or the assignee is not a workspace member or cannot access the project",
    ),
    404: errorResponse("Task not found"),
  },
});

const updateTaskDueDateRoute = createRoute({
  method: "put",
  operationId: "updateTaskDueDate",
  path: "/due-date/{id}",
  tags: ["Tasks"],
  summary: "Update task due date",
  description:
    "Sets or clears a task's due date. The due date must not be before the start date. When the date changes, the task's due-date reminders are reset and `task.due_date_changed` is published. Requires access to the task's project and the `task:update` workspace permission. Returns 402 when the workspace's plan has expired.",
  middleware: [
    workspaceAccess.fromTask(),
    requireWorkspacePermission({ task: ["update"] }),
    requireEntitlement,
  ] as const,
  request: {
    params: taskParam,
    body: {
      required: true,
      content: { "application/json": { schema: updateDueDateBody } },
    },
  },
  responses: {
    200: jsonResponse("The updated task", taskSchema),
    400: errorResponse("Invalid date, or a due date before the start date"),
    403: errorResponse(
      "No access to the project, or missing task:update permission",
    ),
    404: errorResponse("Task not found"),
  },
});

const updateTaskRecurrenceRoute = createRoute({
  method: "put",
  operationId: "updateTaskRecurrence",
  path: "/recurrence/{id}",
  tags: ["Tasks"],
  summary: "Update task recurrence",
  description:
    "Sets a task's repeat rule, or clears it with null. When a repeating task moves into a final column, the next task is created in the project's first open column with its dates moved forward one interval from the completed task's due date, and the rule moves to that new task. A completed task cannot start repeating: reopen it, or set the rule on its next task. Publishes `task.updated`. Requires access to the task's project and the `task:update` workspace permission, plus `task:create` when setting a rule. Returns 402 when the workspace's plan has expired.",
  middleware: [
    workspaceAccess.fromTask(),
    requireTaskRecurrencePermission,
    requireEntitlement,
  ] as const,
  request: {
    params: taskParam,
    body: {
      required: true,
      content: { "application/json": { schema: updateRecurrenceBody } },
    },
  },
  responses: {
    200: jsonResponse("The updated task", taskSchema),
    400: errorResponse("Invalid recurrence rule"),
    403: errorResponse(
      "No access to the project, missing task:update, or missing task:create when setting a rule",
    ),
    404: errorResponse("Task not found"),
    409: errorResponse(
      "The task is completed and no longer holds a rule; reopen it first",
    ),
  },
});

const updateTaskTitleRoute = createRoute({
  method: "put",
  operationId: "updateTaskTitle",
  path: "/title/{id}",
  tags: ["Tasks"],
  summary: "Update task title",
  description:
    "Renames a task. Records the change in the task's activity and publishes `task.title_changed`; sending the current title changes nothing. Requires access to the task's project and the `task:update` workspace permission. Returns 402 when the workspace's plan has expired.",
  middleware: [
    workspaceAccess.fromTask(),
    requireWorkspacePermission({ task: ["update"] }),
    requireEntitlement,
  ] as const,
  request: {
    params: taskParam,
    body: {
      required: true,
      content: { "application/json": { schema: updateTitleBody } },
    },
  },
  responses: {
    200: jsonResponse("The updated task", taskSchema),
    400: errorResponse("Invalid body"),
    403: errorResponse(
      "No access to the project, or missing task:update permission",
    ),
    404: errorResponse("Task not found"),
  },
});

const createTaskImageUploadRoute = createRoute({
  method: "put",
  operationId: "createTaskImageUpload",
  path: "/image-upload/{id}",
  tags: ["Tasks"],
  summary: "Create image upload URL",
  description:
    "Returns a presigned URL for uploading a file, such as an image, used in a task's description or in a comment on it. PUT the bytes to `uploadUrl` with the returned headers before it expires, then call the finalize route with the returned `key`. Requires access to the task's project and the `task:update` workspace permission. Returns 402 when the workspace's plan has expired.",
  middleware: [
    workspaceAccess.fromSharedTask(),
    requireTaskImageUploadPermission(),
    requireEntitlement,
  ] as const,
  request: {
    params: taskParam,
    body: {
      required: true,
      content: { "application/json": { schema: imageUploadBody } },
    },
  },
  responses: {
    200: jsonResponse("The presigned upload", imageUploadSchema),
    400: errorResponse(
      "Missing content type, or a size that is not a positive integer or is above the upload limit",
    ),
    403: errorResponse(
      "No access to the project, or missing task:update/task:comment permission",
    ),
    404: errorResponse("Task not found"),
    503: errorResponse("Image uploads are not configured on this instance"),
  },
});

const finalizeTaskImageUploadRoute = createRoute({
  method: "post",
  operationId: "finalizeTaskImageUpload",
  path: "/image-upload/{id}/finalize",
  tags: ["Tasks"],
  summary: "Finalize image upload",
  description:
    "Confirms an upload after its bytes were PUT to the presigned URL: checks that the stored object exists and matches the declared size and content type, records it as an asset of the task, and returns its ID and the URL to reference it by. Finalizing the same key again updates the existing asset. Requires access to the task's project and the `task:update` workspace permission. Returns 402 when the workspace's plan has expired.",
  middleware: [
    workspaceAccess.fromSharedTask(),
    requireTaskImageUploadPermission(),
    requireEntitlement,
  ] as const,
  request: {
    params: taskParam,
    body: {
      required: true,
      content: { "application/json": { schema: finalizeImageUploadBody } },
    },
  },
  responses: {
    200: jsonResponse("The stored asset", finalizedAssetSchema),
    400: errorResponse(
      "Invalid upload, a key issued for another task or surface, or the stored object is missing or does not match the declared size and content type",
    ),
    403: errorResponse(
      "No access to the project, or missing task:update/task:comment permission",
    ),
    404: errorResponse("Task not found"),
  },
});

const updateTaskDescriptionRoute = createRoute({
  method: "put",
  operationId: "updateTaskDescription",
  path: "/description/{id}",
  tags: ["Tasks"],
  summary: "Update task description",
  description:
    "Replaces a task's description. When it changes, publishes `task.description_changed`, notifies users newly mentioned in it, and removes stored attachments that only the old text referenced. Requires access to the task's project and the `task:update` workspace permission. Returns 402 when the workspace's plan has expired.",
  middleware: [
    workspaceAccess.fromTask(),
    requireWorkspacePermission({ task: ["update"] }),
    requireEntitlement,
  ] as const,
  request: {
    params: taskParam,
    body: {
      required: true,
      content: { "application/json": { schema: updateDescriptionBody } },
    },
  },
  responses: {
    200: jsonResponse("The updated task", taskSchema),
    400: errorResponse("Invalid body"),
    403: errorResponse(
      "No access to the project, or missing task:update permission",
    ),
    404: errorResponse("Task not found"),
  },
});

const descriptionPageRoute = createRoute({
  method: "get",
  operationId: "getTaskDescriptionPage",
  path: "/{id}/description",
  tags: ["Tasks"],
  summary: "Read a description page",
  description:
    "Returns one page of a task's description: up to 32,768 Unicode characters starting at `offset`. Use it to read descriptions that task lists omit. Start at offset 0, then request each `nextOffset` with the `version` from the first page; if the task changes in between, the request fails with 409 and reading must restart from offset 0. Requires access to the task's project and the `task:read` workspace permission.",
  middleware: [
    workspaceAccess.fromSharedTaskId("id"),
    requireTaskReadOrShared(),
  ] as const,
  request: { params: taskParam, query: descriptionPageQuery },
  responses: {
    200: jsonResponse("Description page", descriptionPageSchema),
    400: errorResponse("Invalid offset or version"),
    403: errorResponse("No access to the project, or missing read permission"),
    404: errorResponse("Task not found"),
    409: errorResponse("Description changed; reload from offset zero"),
    503: errorResponse("Description request took too long; retry later"),
  },
});
const descriptionMatchesRoute = createRoute({
  method: "get",
  operationId: "findDeferredTaskDescriptions",
  path: "/description-matches/{projectId}",
  tags: ["Tasks"],
  summary: "Search descriptions omitted from task lists",
  description:
    "Lists the IDs of a project's tasks whose description is above 64 KiB, and so omitted from task lists, and contains `query`, ignoring case. Use it to include those tasks in a text search over a loaded board. Results are sorted by task ID, 100 per page; pass `nextCursor` as `after` for the next page. Requires access to the project and the `task:read` workspace permission.",
  middleware: [
    workspaceAccess.fromProject("projectId"),
    requireWorkspacePermission({ task: ["read"] }),
  ] as const,
  request: { params: projectIdParam, query: descriptionMatchesQuery },
  responses: {
    200: jsonResponse("Matching task IDs", descriptionMatchesSchema),
    400: errorResponse("Invalid search query or cursor"),
    403: errorResponse("No access to the project, or missing read permission"),
    503: errorResponse("Description search took too long; retry later"),
    404: errorResponse("Project not found"),
  },
});

const task = apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(descriptionPageRoute, async (c) =>
    c.json(
      await getDescriptionPage(c.req.valid("param").id, c.req.valid("query")),
      200,
    ),
  )
  .openapi(descriptionMatchesRoute, async (c) => {
    const { query, after } = c.req.valid("query");
    return c.json(
      await getDeferredDescriptionMatches(
        c.req.valid("param").projectId,
        query,
        after,
      ),
      200,
    );
  })
  // Registered ahead of the `/{id}` routes, which would otherwise claim it.
  .openapi(listAssignedTasksRoute, async (c) => {
    const { workspaceId, countOnly } = c.req.valid("query");
    return c.json(
      await getAssignedTasks(
        workspaceId,
        c.get("userId"),
        countOnly === "true",
      ),
      200,
    );
  })
  .openapi(listTasksRoute, async (c) => {
    const { projectId } = c.req.valid("param");
    const filters = c.req.valid("query") || {};

    const tasks = await getTasks(projectId, filters, c.get("userId"));

    return c.json(tasks, 200);
  })
  .openapi(bulkUpdateTasksRoute, async (c) => {
    const { taskIds, operation, value, dueDateTimeZone, expectedColumn } =
      c.req.valid("json");
    const userId = c.get("userId");

    if (!userId) {
      throw new HTTPException(401, { message: "Unauthorized" });
    }

    if (
      operation !== "delete" &&
      operation !== "updateDueDate" &&
      value === undefined
    ) {
      throw new HTTPException(400, {
        message: "Value is required for this operation",
      });
    }

    if (expectedColumn && expectedColumn.workspaceId !== c.get("workspaceId"))
      throw new HTTPException(409, {
        message: "Project changed workspaces. Refresh your selection.",
      });
    const result = await bulkUpdateTasks({
      taskIds,
      operation,
      value,
      dueDateTimeZone,
      userId,
      expectedColumn,
    });

    return c.json(result, 200);
  })
  .openapi(stagedUploadRoute, async (c) =>
    c.json(
      await stageTaskAssetUpload(
        c.req.valid("param").projectId,
        c.get("userId"),
        c.req.valid("json"),
      ),
      200,
    ),
  )
  .openapi(finalizeStagedUploadRoute, async (c) => {
    const asset = await finalizeStagedTaskAsset(
      c.req.valid("param").projectId,
      c.get("userId"),
      c.req.valid("json"),
    );
    const base = normalizeApiServerUrl(
      process.env.KANEO_API_URL || new URL(c.req.url).origin,
    );
    return c.json({ id: asset.id, url: `${base}/asset/${asset.id}` }, 200);
  })
  .openapi(reorderTasksRoute, async (c) => {
    const { projectId, tasks, expectedTasks } = c.req.valid("json");
    return c.json(
      await reorderTasks(projectId, tasks, c.get("userId"), expectedTasks),
      200,
    );
  })
  .openapi(createTaskRoute, async (c) => {
    const { projectId } = c.req.param();
    const {
      title,
      description,
      startDate,
      dueDate,
      priority,
      status,
      userId,
      recurrence,
      customFields,
      draftAssetIds,
    } = c.req.valid("json");

    const parsedStartDate =
      startDate !== undefined
        ? validateAndParseDate(startDate, "startDate")
        : undefined;
    const parsedDueDate =
      dueDate !== undefined
        ? validateAndParseDate(dueDate, "dueDate")
        : undefined;

    validateDateRange(parsedStartDate, parsedDueDate);

    const task = await createTask({
      projectId,
      currentUserId: c.get("userId"),
      userId: userId,
      title,
      description,
      startDate: parsedStartDate,
      dueDate: parsedDueDate,
      priority,
      status,
      recurrence,
      customFields,
      draftAssetIds,
    });

    return c.json(task, 200);
  })
  .openapi(duplicateTaskRoute, async (c) => {
    const { id } = c.req.valid("param");
    const { title } = c.req.valid("json");
    return c.json(
      await duplicateTask({
        taskId: id,
        title,
        currentUserId: c.get("userId"),
        canUpdateTasks: await hasWorkspacePermission(c, { task: ["update"] }),
      }),
      200,
    );
  })
  .openapi(getTaskByTicketIdRoute, async (c) => {
    const { ticketId } = c.req.valid("param");
    return c.json(
      await getTaskByTicketId(
        ticketId,
        c.get("userId"),
        c.req.valid("query"),
        c.get("apiKey")?.permissions,
      ),
      200,
    );
  })
  .openapi(getTaskRoute, async (c) => {
    const { id } = c.req.valid("param");

    const task = await getTask(
      id,
      c.req.valid("query").view === "board",
      c.get("userId"),
    );

    return c.json(task, 200);
  })
  .openapi(moveTaskRoute, async (c) => {
    const { id } = c.req.valid("param");
    const { destinationProjectId, destinationStatus } = c.req.valid("json");
    const currentUserId = c.get("userId");

    const result = await moveTask({
      taskId: id,
      destinationProjectId,
      destinationStatus,
      currentUserId,
    });

    return c.json(result, 200);
  })
  .openapi(updateTaskRoute, async (c) => {
    const { id } = c.req.valid("param");
    const {
      title,
      description,
      startDate,
      dueDate,
      priority,
      status,
      projectId,
      position,
      userId,
    } = c.req.valid("json");

    const currentUserId = c.get("userId");

    const parsedStartDate =
      startDate !== undefined
        ? validateAndParseDate(startDate, "startDate")
        : undefined;
    const parsedDueDate =
      dueDate !== undefined
        ? validateAndParseDate(dueDate, "dueDate")
        : undefined;

    validateDateRange(parsedStartDate, parsedDueDate);

    const task = await updateTask({
      id,
      title,
      status,
      startDate: parsedStartDate,
      dueDate: parsedDueDate,
      projectId,
      description,
      priority,
      position,
      userId,
      currentUserId,
    });

    return c.json(task, 200);
  })
  .openapi(patchTaskRoute, async (c) => {
    const { id } = c.req.valid("param");
    const changes = c.req.valid("json");
    if (
      changes.userId !== undefined &&
      !(await hasWorkspacePermission(c, { task: ["assign"] }))
    ) {
      throw new HTTPException(403, {
        message: "Missing task:assign permission",
      });
    }

    const task = await patchTask(
      id,
      c.get("workspaceId"),
      c.get("userId"),
      changes,
    );
    return c.json(task, 200);
  })
  .openapi(exportTasksRoute, async (c) => {
    const { projectId } = c.req.valid("param");

    const exportData = await exportTasks(projectId);

    return c.json(exportData, 200);
  })
  .openapi(importTasksRoute, async (c) => {
    const { projectId } = c.req.valid("param");
    const { tasks } = c.req.valid("json");
    const currentUserId = c.get("userId");

    const result = await importTasks(projectId, tasks, currentUserId);

    return c.json(result, 200);
  })
  .openapi(deleteTaskRoute, async (c) => {
    const { id } = c.req.valid("param");

    const currentUserId = c.get("userId");
    const task = await deleteTask(id, currentUserId);

    return c.json(task, 200);
  })
  .openapi(updateTaskStatusRoute, async (c) => {
    const { id } = c.req.valid("param");
    const { status } = c.req.valid("json");
    const currentUserId = c.get("userId");

    const task = await updateTaskStatus({ id, status, currentUserId });

    return c.json(task, 200);
  })
  .openapi(updateTaskPriorityRoute, async (c) => {
    const { id } = c.req.valid("param");
    const { priority } = c.req.valid("json");
    const currentUserId = c.get("userId");

    const task = await updateTaskPriority({ id, priority, currentUserId });

    return c.json(task, 200);
  })
  .openapi(updateTaskAssigneeRoute, async (c) => {
    const { id } = c.req.valid("param");
    const { userId } = c.req.valid("json");
    const currentUserId = c.get("userId");

    const task = await updateTaskAssignee({ id, userId, currentUserId });

    return c.json(task, 200);
  })
  .openapi(updateTaskDueDateRoute, async (c) => {
    const { id } = c.req.valid("param");
    const { dueDate = null, dueDateTimeZone } = c.req.valid("json");
    const currentUserId = c.get("userId");

    const task = await updateTaskDueDate({
      id,
      dueDateTimeZone,
      dueDate: dueDate ? validateAndParseDate(dueDate, "dueDate") : null,
      currentUserId,
    });

    return c.json(task, 200);
  })
  .openapi(updateTaskRecurrenceRoute, async (c) => {
    const { id } = c.req.valid("param");
    const { recurrence } = c.req.valid("json");
    const currentUserId = c.get("userId");

    const task = await updateTaskRecurrence({ id, recurrence, currentUserId });

    return c.json(task, 200);
  })
  .openapi(updateTaskTitleRoute, async (c) => {
    const { id } = c.req.valid("param");
    const { title } = c.req.valid("json");
    const currentUserId = c.get("userId");

    const task = await updateTaskTitle({ id, title, currentUserId });

    return c.json(task, 200);
  })
  .openapi(createTaskImageUploadRoute, async (c) => {
    const { id } = c.req.valid("param");
    const { filename, contentType, size, surface } = c.req.valid("json");

    try {
      validateTaskAssetUploadInput(contentType, size);
    } catch (error) {
      throw new HTTPException(400, {
        message:
          error instanceof Error
            ? error.message
            : "Invalid image upload request",
      });
    }

    const [taskContext] = await db
      .select({
        taskId: taskTable.id,
        projectId: taskTable.projectId,
        workspaceId: workspaceTable.id,
      })
      .from(taskTable)
      .innerJoin(projectTable, eq(taskTable.projectId, projectTable.id))
      .innerJoin(
        workspaceTable,
        eq(projectTable.workspaceId, workspaceTable.id),
      )
      .where(eq(taskTable.id, id))
      .limit(1);

    if (!taskContext) {
      throw new HTTPException(404, { message: "Task not found" });
    }

    try {
      const upload = await createTaskImageUploadUrl({
        workspaceId: taskContext.workspaceId,
        projectId: taskContext.projectId,
        taskId: taskContext.taskId,
        surface,
        filename,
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
  .openapi(finalizeTaskImageUploadRoute, async (c) => {
    const { id } = c.req.valid("param");
    const { key, filename, contentType, size, surface } = c.req.valid("json");
    const userId = c.get("userId");

    try {
      validateTaskAssetUploadInput(contentType, size);
    } catch (error) {
      throw new HTTPException(400, {
        message:
          error instanceof Error
            ? error.message
            : "Invalid image upload request",
      });
    }

    const [taskContext] = await db
      .select({
        taskId: taskTable.id,
        projectId: taskTable.projectId,
        workspaceId: workspaceTable.id,
      })
      .from(taskTable)
      .innerJoin(projectTable, eq(taskTable.projectId, projectTable.id))
      .innerJoin(
        workspaceTable,
        eq(projectTable.workspaceId, workspaceTable.id),
      )
      .where(eq(taskTable.id, id))
      .limit(1);

    if (!taskContext) {
      throw new HTTPException(404, { message: "Task not found" });
    }

    const normalizedKey = key.trim();
    if (
      !assertTaskImageKeyMatchesContext(normalizedKey, {
        workspaceId: taskContext.workspaceId,
        projectId: taskContext.projectId,
        taskId: taskContext.taskId,
        surface,
      })
    ) {
      throw new HTTPException(400, {
        message: "Image upload key does not match the task context.",
      });
    }

    const asset = await withVerifiedStorageObject(
      normalizedKey,
      async () => {
        try {
          return await verifyTaskAssetUpload(normalizedKey, {
            size,
            contentType,
          });
        } catch (error) {
          throw new HTTPException(
            error instanceof InvalidUploadedAssetError ? 400 : 503,
            {
              message:
                error instanceof InvalidUploadedAssetError
                  ? error.message
                  : "Unable to verify uploaded object.",
            },
          );
        }
      },
      async (db, uploaded) => {
        const [existingAsset] = await db
          .select({ id: assetTable.id })
          .from(assetTable)
          .where(eq(assetTable.objectKey, normalizedKey))
          .limit(1);

        const [saved] = existingAsset
          ? await db
              .update(assetTable)
              .set({
                workspaceId: taskContext.workspaceId,
                projectId: taskContext.projectId,
                taskId: taskContext.taskId,
                filename,
                mimeType: uploaded.contentType,
                size: uploaded.size,
                kind: isImageContentType(uploaded.contentType)
                  ? "image"
                  : "attachment",
                surface,
                createdBy: userId || null,
              })
              .where(eq(assetTable.id, existingAsset.id))
              .returning({
                id: assetTable.id,
              })
          : await db
              .insert(assetTable)
              .values({
                workspaceId: taskContext.workspaceId,
                projectId: taskContext.projectId,
                taskId: taskContext.taskId,
                objectKey: normalizedKey,
                filename,
                mimeType: uploaded.contentType,
                size: uploaded.size,
                kind: isImageContentType(uploaded.contentType)
                  ? "image"
                  : "attachment",
                surface,
                createdBy: userId || null,
              })
              .returning({
                id: assetTable.id,
              });

        return saved;
      },
    );

    if (!asset) {
      throw new HTTPException(500, {
        message: "Failed to save asset",
      });
    }

    const apiBaseUrl = normalizeApiServerUrl(
      process.env.KANEO_API_URL || new URL(c.req.url).origin,
    );
    return c.json(
      {
        id: asset.id,
        url: `${apiBaseUrl}/asset/${asset.id}`,
      },
      200,
    );
  })
  .openapi(updateTaskDescriptionRoute, async (c) => {
    const { id } = c.req.valid("param");
    const { description } = c.req.valid("json");
    const currentUserId = c.get("userId");

    const task = await updateTaskDescription({
      id,
      description,
      currentUserId,
    });

    return c.json(task, 200);
  })
  .route("/", taskShareRoutes);

export default task;
