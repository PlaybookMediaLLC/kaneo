import { brandText } from "@kaneo/branding";
import {
  apiRouter,
  type BaseVariables,
  createRoute,
  errorResponse,
  jsonResponse,
  z,
} from "../openapi";
import { readSyncRules } from "../plugins/sync/rules";
import db from "../database";
import { requireWorkspacePermission } from "../utils/require-workspace-permission";
import { workspaceAccess } from "../utils/workspace-access-middleware";
import { getSyncIntegration } from "./controllers/get-integration";
import { getAuthorizedSyncProject } from "./controllers/authorized-project";
import { previewSyncRules } from "./controllers/preview-rules";
import { resumeSync } from "./controllers/resume-sync";
import { reviewSyncResume } from "./controllers/review-resume";
import { saveSyncRules } from "./controllers/save-rules";
import {
  resumeBody,
  resumeParams,
  resumePreviewSchema,
  rulesBody,
  saveRulesBody,
  syncParams,
  syncPreviewSchema,
} from "./schema";

const access = [
  workspaceAccess.fromProject("projectId"),
  requireWorkspacePermission({ project: ["read"], task: ["read"] }),
];
const manage = [
  ...access,
  requireWorkspacePermission({ workspace: ["manage_settings"] }),
];
const errors = {
  400: errorResponse(
    "Invalid rule, or the rule selects labels that are not workspace labels (`Select existing labels from this workspace`)",
  ),
  403: errorResponse(
    "No access to the project, missing a required permission, or the project moved to another workspace during the request",
  ),
  404: errorResponse(
    "Project not found, no integration for this provider (`Integration not found`), or the issue link was not found (`Linked task not found`)",
  ),
  409: errorResponse(
    "The stored sync rules are invalid, or the configuration, impact or comparison changed; preview or review again",
  ),
};
const path = "/project/{projectId}/{provider}";
const body = <T extends z.ZodType>(schema: T) => ({
  required: true as const,
  content: { "application/json": { schema } },
});

const getRoute = createRoute({
  method: "get",
  path,
  operationId: "getIntegrationSyncRules",
  tags: ["Integration sync"],
  summary: "Get sync rules and current task scope",
  description:
    "Returns the integration's saved label rules and the tasks they currently affect, with a `previewToken` for saving the same rules. `pausedTasks` is paged 25 at a time with the `after` cursor. Rules remain active when advanced mode is hidden. Paused issue links are preserved; eligible paused tasks require review before resuming. Requires access to the project and the `project:read` and `task:read` workspace permissions.",
  middleware: access,
  request: {
    params: syncParams,
    query: z.object({
      after: z.string().optional().openapi({
        description:
          "Cursor for the next page of `pausedTasks`: the `pausedNextCursor` from the previous response. Only tasks with a greater ID are returned. Omit it for the first page.",
        example: "p15q5mwm4dm31qgfyrygj35y",
      }),
    }),
  },
  responses: {
    200: jsonResponse("Saved rules and scope", syncPreviewSchema),
    ...errors,
  },
});
const previewRoute = createRoute({
  method: "post",
  path: `${path}/preview`,
  operationId: "previewIntegrationSyncRules",
  tags: ["Integration sync"],
  summary: "Preview a sync rule change",
  description:
    "Returns the impact of new label rules without saving them: matching tasks, new exports, paused links (first page only) and a token bound to the current integration and impact. Outgoing labels are workspace label IDs; incoming labels are exact repository label names. Requires access to the project and the `project:read`, `task:read` and `workspace:manage_settings` workspace permissions.",
  middleware: manage,
  request: { params: syncParams, body: body(rulesBody) },
  responses: {
    200: jsonResponse("Proposed rule impact", syncPreviewSchema),
    ...errors,
  },
});
const saveRoute = createRoute({
  method: "patch",
  path,
  operationId: "saveIntegrationSyncRules",
  tags: ["Integration sync"],
  summary: "Apply a previewed sync rule",
  description:
    "Saves label rules only if `previewToken` still matches the current integration and impact. Excluded links are paused, never deleted. Newly matching unlinked tasks are exported through the integration event path. Paused links require explicit review to resume. Publishes `integration.sync_rules_changed` and `project.updated` events and returns the saved rules with their current scope. Requires access to the project and the `project:read`, `task:read` and `workspace:manage_settings` workspace permissions.",
  middleware: manage,
  request: { params: syncParams, body: body(saveRulesBody) },
  responses: {
    200: jsonResponse("Saved rules and current scope", syncPreviewSchema),
    ...errors,
  },
});
const reviewRoute = createRoute({
  method: "get",
  path: `${path}/links/{linkId}/review`,
  operationId: "reviewIntegrationSyncResume",
  tags: ["Integration sync"],
  summary: "Compare a paused task with its external issue",
  description:
    "Reads the external issue from the provider and returns its title, description and open or closed state next to the task's, with a comparison `token` for resuming. Nothing is changed. The integration must be on, the link paused and the task matching the current outgoing rule. Requires access to the project and the `project:read`, `task:read` and `workspace:manage_settings` workspace permissions.",
  middleware: manage,
  request: { params: resumeParams },
  responses: {
    200: jsonResponse(
      "Current values and comparison token",
      resumePreviewSchema,
    ),
    ...errors,
    409: errorResponse(
      "The integration is off, the link is not paused, or the task does not match the current rule; or the stored sync rules are invalid",
    ),
    502: errorResponse(
      "External issue could not be read from the provider; sync remains paused",
    ),
  },
});
const resumeRoute = createRoute({
  method: "post",
  path: `${path}/links/{linkId}/resume`,
  operationId: "resumeIntegrationSync",
  tags: ["Integration sync"],
  summary: "Resume a reviewed issue link",
  description: brandText(
    "Resumes sync for a reviewed issue link. Explicitly choose the current Kaneo or repository title, description and open/closed state with `source`. Existing links are reused; historical comments are not replayed. The task must still match its outgoing rule. A changed comparison requires another review. Afterwards the issue is read again to confirm the values; if that fails, the link is paused again and an error is returned. Publishes `task.updated` and `project.updated` events. Requires access to the project and the `project:read`, `task:read`, `task:update` and `workspace:manage_settings` workspace permissions.",
  ),
  middleware: [...manage, requireWorkspacePermission({ task: ["update"] })],
  request: { params: resumeParams, body: body(resumeBody) },
  responses: {
    200: jsonResponse(
      "Sync resumed",
      z.object({
        success: z.boolean().openapi({
          description: "Always `true` when sync was resumed.",
          example: true,
        }),
      }),
    ),
    ...errors,
    409: errorResponse(
      "Comparison changed, the issue changed while resuming, no matching open or final column exists, or synchronization is busy; review or retry",
    ),
    502: errorResponse(
      "External issue could not be read, updated or verified; sync remains paused",
    ),
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(getRoute, async (c) => {
    const { projectId, provider } = c.req.valid("param");
    return c.json(
      await db.transaction(async (tx) => {
        await getAuthorizedSyncProject(
          projectId,
          c.get("workspaceId"),
          tx,
          true,
        );
        const integration = await getSyncIntegration(projectId, provider, tx);
        return previewSyncRules(
          integration,
          readSyncRules(integration.config)!,
          tx,
          c.req.valid("query").after,
        );
      }),
      200,
    );
  })
  .openapi(previewRoute, async (c) => {
    const { projectId, provider } = c.req.valid("param");
    return c.json(
      await db.transaction(async (tx) => {
        await getAuthorizedSyncProject(
          projectId,
          c.get("workspaceId"),
          tx,
          true,
        );
        return previewSyncRules(
          await getSyncIntegration(projectId, provider, tx),
          c.req.valid("json").rules,
          tx,
        );
      }),
      200,
    );
  })
  .openapi(saveRoute, async (c) => {
    const { projectId, provider } = c.req.valid("param");
    const { rules, previewToken } = c.req.valid("json");
    return c.json(
      await saveSyncRules(
        projectId,
        provider,
        rules,
        previewToken,
        c.get("workspaceId"),
      ),
      200,
    );
  })
  .openapi(reviewRoute, async (c) => {
    const { projectId, provider, linkId } = c.req.valid("param");
    const review = await reviewSyncResume(
      projectId,
      provider,
      linkId,
      c.get("workspaceId"),
    );
    return c.json(
      {
        task: {
          id: review.task.id,
          number: review.task.number,
          title: review.task.title,
        },
        local: review.local,
        remote: review.remote,
        token: review.token,
      },
      200,
    );
  })
  .openapi(resumeRoute, async (c) => {
    const { projectId, provider, linkId } = c.req.valid("param");
    const { source, token } = c.req.valid("json");
    return c.json(
      await resumeSync(
        projectId,
        provider,
        linkId,
        token,
        source,
        c.get("workspaceId"),
      ),
      200,
    );
  });
