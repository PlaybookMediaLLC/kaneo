import {
  apiRouter,
  createRoute,
  errorResponse,
  jsonResponse,
} from "../openapi";
import { requireWorkspacePermission } from "../utils/require-workspace-permission";
import { workspaceAccess } from "../utils/workspace-access-middleware";
import createCustomField from "./controllers/create-custom-field";
import deleteCustomField from "./controllers/delete-custom-field";
import getCustomFieldFilterValues from "./controllers/get-custom-field-filter-values";
import getCustomFieldValuesByProject from "./controllers/get-custom-field-values-by-project";
import getCustomFieldValuesByTask from "./controllers/get-custom-field-values-by-task";
import getCustomFieldsByProject from "./controllers/get-custom-fields-by-project";
import reorderCustomFields from "./controllers/reorder-custom-field";
import setCustomFieldValue from "./controllers/set-custom-field-value";
import updateCustomField from "./controllers/update-custom-field";
import {
  customFieldDefinitionListSchema,
  customFieldDefinitionSchema,
  customFieldFilterValuesListSchema,
  customFieldValueListSchema,
  reorderCustomFieldsResponseSchema,
  setCustomFieldValueResponseSchema,
} from "./response";
import {
  createCustomFieldBody,
  customFieldIdParam,
  projectIdParam,
  reorderCustomFieldsBody,
  setCustomFieldValueBody,
  taskIdParam,
  updateCustomFieldBody,
} from "./schema";

const getCustomFieldsRoute = createRoute({
  method: "get",
  operationId: "getCustomFieldsByProject",
  path: "/project/{projectId}",
  tags: ["Custom Fields"],
  summary: "List custom fields",
  description:
    "Lists a project's custom field definitions, sorted by position. Requires the `project:read` workspace permission and access to the project.",
  middleware: [
    workspaceAccess.fromProject("projectId"),
    requireWorkspacePermission({ project: ["read"] }),
  ] as const,
  request: { params: projectIdParam },
  responses: {
    200: jsonResponse(
      "List of custom field definitions",
      customFieldDefinitionListSchema,
    ),
    403: errorResponse("No access to the project, or missing read permission"),
    404: errorResponse("Project not found"),
  },
});

const getCustomFieldValuesByProjectRoute = createRoute({
  method: "get",
  operationId: "getCustomFieldValuesByProject",
  path: "/project/{projectId}/values",
  tags: ["Custom Fields"],
  summary: "List project custom field values",
  description:
    "Lists the stored custom field values of every task in a project, in no particular order, each with its field's name, type, position and options. Tasks without a stored value for a field have no entry for it. Requires the `task:read` workspace permission and access to the project.",
  middleware: [
    workspaceAccess.fromProject("projectId"),
    requireWorkspacePermission({ task: ["read"] }),
  ] as const,
  request: { params: projectIdParam },
  responses: {
    200: jsonResponse(
      "List of custom field values for the project",
      customFieldValueListSchema,
    ),
    403: errorResponse("No access to the project, or missing read permission"),
    404: errorResponse("Project not found"),
  },
});

const getCustomFieldValuesByTaskRoute = createRoute({
  method: "get",
  operationId: "getCustomFieldValuesByTask",
  path: "/task/{taskId}",
  tags: ["Custom Fields"],
  summary: "List task custom field values",
  description:
    "Lists a task's stored custom field values, each with its field's name, type, position and options. Requires the `task:read` workspace permission and access to the task's project.",
  middleware: [
    workspaceAccess.fromTaskId("taskId"),
    requireWorkspacePermission({ task: ["read"] }),
  ] as const,
  request: { params: taskIdParam },
  responses: {
    200: jsonResponse(
      "List of custom field values for the task",
      customFieldValueListSchema,
    ),
    403: errorResponse(
      "No access to the project, or missing task:read permission",
    ),
    404: errorResponse("Task not found"),
  },
});

const getCustomFieldFilterValuesRoute = createRoute({
  method: "get",
  operationId: "getCustomFieldFilterValues",
  path: "/project/{projectId}/filter-values",
  tags: ["Custom Fields"],
  summary: "List custom field filter values",
  description:
    "Lists, for each custom field of a project, the distinct non-empty values its tasks currently have, for building filters. Requires the `task:read` workspace permission and access to the project.",
  middleware: [
    workspaceAccess.fromProject("projectId"),
    requireWorkspacePermission({ task: ["read"] }),
  ] as const,
  request: { params: projectIdParam },
  responses: {
    200: jsonResponse(
      "Distinct values used for each custom field",
      customFieldFilterValuesListSchema,
    ),
    403: errorResponse("No access to the project, or missing read permission"),
    404: errorResponse("Project not found"),
  },
});

const createCustomFieldRoute = createRoute({
  method: "post",
  operationId: "createCustomField",
  path: "/",
  tags: ["Custom Fields"],
  summary: "Create custom field",
  description:
    "Creates a custom field at the end of the project's field list. When a default value is given, every existing task in the project without a value gets it. Requires the `project:update` workspace permission and access to the project.",
  middleware: [
    workspaceAccess.fromProject("projectId"),
    requireWorkspacePermission({ project: ["update"] }),
  ] as const,
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: createCustomFieldBody } },
    },
  },
  responses: {
    200: jsonResponse("The created custom field", customFieldDefinitionSchema),
    400: errorResponse(
      "Invalid body, blank name, or a default value that does not fit the field type or options",
    ),
    403: errorResponse(
      "No access to the project, or missing project:update permission",
    ),
    404: errorResponse("Project not found"),
  },
});

const reorderCustomFieldsRoute = createRoute({
  method: "put",
  operationId: "reorderCustomFields",
  path: "/reorder/{projectId}",
  tags: ["Custom Fields"],
  summary: "Reorder custom fields",
  description:
    "Sets new positions for some or all of a project's custom fields in one transaction and returns every field of the project, sorted by position. Requires the `project:update` workspace permission and access to the project.",
  middleware: [
    workspaceAccess.fromProject("projectId"),
    requireWorkspacePermission({ project: ["update"] }),
  ] as const,
  request: {
    params: projectIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: reorderCustomFieldsBody } },
    },
  },
  responses: {
    200: jsonResponse(
      "The reordered custom fields",
      reorderCustomFieldsResponseSchema,
    ),
    400: errorResponse("A custom field does not belong to this project"),
    403: errorResponse(
      "No access to the project, or missing project:update permission",
    ),
    404: errorResponse("Project not found"),
  },
});

const setCustomFieldValueRoute = createRoute({
  method: "put",
  operationId: "setCustomFieldValue",
  path: "/value",
  tags: ["Custom Fields"],
  summary: "Set custom field value",
  description:
    "Creates or replaces a task's value for a custom field. The value is validated against the field type and options. Repeating the same request leaves the same value. Requires the `task:update` workspace permission and access to the task's project.",
  middleware: [
    workspaceAccess.fromTaskId("taskId"),
    requireWorkspacePermission({ task: ["update"] }),
  ] as const,
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: setCustomFieldValueBody } },
    },
  },
  responses: {
    200: jsonResponse(
      "The saved custom field value",
      setCustomFieldValueResponseSchema,
    ),
    400: errorResponse(
      "Invalid body, empty value for a required field, value that does not fit the field type, or an unknown or hidden option",
    ),
    403: errorResponse(
      "No access to the project, or missing task:update permission",
    ),
    404: errorResponse(
      "Task not found, or the custom field is not in the task's project",
    ),
  },
});

const deleteCustomFieldRoute = createRoute({
  method: "delete",
  operationId: "deleteCustomField",
  path: "/{id}",
  tags: ["Custom Fields"],
  summary: "Delete custom field",
  description:
    "Deletes a custom field and its values on every task, and returns the deleted definition. Requires the `project:update` workspace permission and access to the project.",
  middleware: [
    workspaceAccess.fromCustomField("id"),
    requireWorkspacePermission({ project: ["update"] }),
  ] as const,
  request: { params: customFieldIdParam },
  responses: {
    200: jsonResponse("The deleted custom field", customFieldDefinitionSchema),
    403: errorResponse(
      "No access to the project, or missing project:update permission",
    ),
    404: errorResponse("Custom field not found"),
  },
});

const updateCustomFieldRoute = createRoute({
  method: "put",
  operationId: "updateCustomField",
  path: "/{id}",
  tags: ["Custom Fields"],
  summary: "Update custom field",
  description:
    "Updates a custom field's name, required flag, default, or options; omitted fields keep their values. The type can't change, except between dropdown and multiselect. Options that tasks still use can't be removed or renamed; the request is rejected instead of changing task values. Requires the `project:update` workspace permission and access to the project.",
  middleware: [
    workspaceAccess.fromCustomField("id"),
    requireWorkspacePermission({ project: ["update"] }),
  ] as const,
  request: {
    params: customFieldIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: updateCustomFieldBody } },
    },
  },
  responses: {
    200: jsonResponse("The updated custom field", customFieldDefinitionSchema),
    400: errorResponse(
      "Invalid body, a type change, or removing an option that tasks still use",
    ),
    403: errorResponse(
      "No access to the project, or missing project:update permission",
    ),
    404: errorResponse("Custom field not found"),
  },
});

const customField = apiRouter()
  .openapi(getCustomFieldsRoute, async (c) =>
    c.json(await getCustomFieldsByProject(c.req.valid("param").projectId), 200),
  )
  .openapi(getCustomFieldValuesByProjectRoute, async (c) =>
    c.json(
      await getCustomFieldValuesByProject(c.req.valid("param").projectId),
      200,
    ),
  )
  .openapi(getCustomFieldValuesByTaskRoute, async (c) =>
    c.json(await getCustomFieldValuesByTask(c.req.valid("param").taskId), 200),
  )
  .openapi(getCustomFieldFilterValuesRoute, async (c) =>
    c.json(
      await getCustomFieldFilterValues(c.req.valid("param").projectId),
      200,
    ),
  )
  .openapi(createCustomFieldRoute, async (c) => {
    const { projectId, name, type, required, defaultValue, options } =
      c.req.valid("json");

    return c.json(
      await createCustomField(
        projectId,
        name,
        type,
        required,
        defaultValue,
        options,
      ),
      200,
    );
  })
  .openapi(reorderCustomFieldsRoute, async (c) => {
    const { projectId } = c.req.valid("param");
    const { fields } = c.req.valid("json");

    return c.json(await reorderCustomFields(projectId, fields), 200);
  })
  .openapi(setCustomFieldValueRoute, async (c) => {
    const { taskId, fieldId, value } = c.req.valid("json");

    return c.json(await setCustomFieldValue(taskId, fieldId, value), 200);
  })
  .openapi(deleteCustomFieldRoute, async (c) =>
    c.json(await deleteCustomField(c.req.valid("param").id), 200),
  )
  .openapi(updateCustomFieldRoute, async (c) =>
    c.json(
      await updateCustomField(c.req.valid("param").id, c.req.valid("json")),
      200,
    ),
  );

export default customField;
