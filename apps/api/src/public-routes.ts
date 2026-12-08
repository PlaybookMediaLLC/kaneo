import type { OpenAPIHono } from "@hono/zod-openapi";
import { sql } from "drizzle-orm";
import type { ApiEnvironment } from "./api-environment";
import {
  handleBackchannelLogoutRoute,
  MAX_LOGOUT_REQUEST_BYTES,
  noStore,
} from "./backchannel-logout";
import { publicCalendarFeed } from "./calendar-feed";
import db from "./database";
import { validationHookWithMessage } from "./errors/validation-error";
import { handleGiteaWebhookRoute } from "./gitea-integration";
import { handleGithubWebhookRoute } from "./github-integration";
import { handleGitlabWebhookRoute } from "./gitlab-integration";
import { tangledWebhook } from "./tangled-integration/webhook";
import getInstanceStatus from "./instance/controllers/get-instance-status";
import { createRoute, errorResponse, jsonResponse, z } from "./openapi";
import { dispatchPluginWebhook, servePluginAsset } from "./plugin-host";
import { getPublicProject } from "./project/controllers/get-public-project";
import quillsPublic from "./quills/public";
import { localStorageRoutes } from "./storage/local-driver";
import {
  getDescriptionPage,
  getPublicProjectDescriptionPage,
} from "./task/description-pages";
import { boardSchema, descriptionPageSchema } from "./task/response";
import { descriptionPageQuery, listTasksQuery } from "./task/schema";
import { boundedRequestBody } from "./utils/bounded-request-body";
import { getInvitationDetails } from "./utils/check-registration-allowed";

export function registerPublicRoutes(api: OpenAPIHono<ApiEnvironment>) {
  api.get("/health", (c) => {
    return c.json({ status: "ok" });
  });

  api.get("/ready", async (c) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        db.execute(sql`SELECT 1`),
        new Promise((_, reject) => {
          timer = setTimeout(
            () => reject(new Error("readiness timeout")),
            2_000,
          );
          timer.unref();
        }),
      ]);
      return c.json({ status: "ready" });
    } catch {
      return c.json({ status: "not_ready" }, 503);
    } finally {
      if (timer) clearTimeout(timer);
    }
  });

  api.route("/storage/local", localStorageRoutes);

  api.openapi(
    createRoute({
      method: "get",
      operationId: "getInstanceStatus",
      path: "/instance/status",
      tags: ["Instance"],
      summary: "Get instance status",
      description:
        "Returns the setup state of the instance: whether any user account exists and whether an instance administrator exists. Needs no authentication. While `hasUsers` is false, the next account to sign up becomes the instance administrator.",
      security: [],
      responses: {
        200: jsonResponse(
          "Instance status",
          z
            .object({
              hasUsers: z.boolean().openapi({
                description:
                  "Whether at least one user account exists. Anonymous accounts are not counted.",
                example: true,
              }),
              hasAdmin: z.boolean().openapi({
                description:
                  "Whether at least one user has the instance `admin` role.",
                example: true,
              }),
            })
            .openapi("InstanceStatus", {
              description: "Setup state of the instance.",
            }),
        ),
      },
    }),
    async (c) => c.json(await getInstanceStatus(), 200),
  );

  const publicProjectApi = api
    .openapi(
      createRoute({
        method: "get",
        operationId: "getPublicProject",
        path: "/public-project/{id}",
        tags: ["Projects"],
        summary: "Get a public project board",
        description:
          "Returns one page of a public project's board without authentication. The project must be public and its workspace not archived; visibility is checked before tasks are loaded. The query parameters filter, sort and paginate tasks as on the private board. On public boards `isSubtask` is always false and external links leave out the integration ID and private sync metadata. Continue through `pagination.totalPages` for all tasks and, for each task page, through `relatedPage` up to `pagination.relatedTotalPages` for all labels, external links and columns. Start over if `pagination.revision` or `pagination.relatedRevision` changes between pages.",
        security: [],
        request: {
          params: z.object({
            id: z.string().openapi({
              description: "ID of the public project.",
              example: "cef5d6uaajgxwpe38vkp4khl",
            }),
          }),
          query: listTasksQuery,
        },
        responses: {
          200: jsonResponse(
            "A public board page",
            boardSchema.shape.data
              .extend({ pagination: boardSchema.shape.pagination })
              .openapi("PublicBoardPage", {
                description:
                  "One page of a public project board: the project, its columns with this page's tasks, and the pagination state.",
              }),
          ),
          403: errorResponse("Project is not public"),
          404: errorResponse("Project not found, or its workspace is archived"),
          400: errorResponse("Invalid pagination or filter parameters"),
          503: errorResponse("Task list request took too long; retry later"),
        },
      }),
      async (c) => {
        const { id } = c.req.valid("param");
        const project = await getPublicProject(id, c.req.valid("query"));
        return c.json(project, 200);
      },
      validationHookWithMessage("Invalid task pagination or filters"),
    )
    .openapi(
      createRoute({
        method: "get",
        operationId: "getPublicProjectDescriptionPage",
        path: "/public-project/{id}/description",
        tags: ["Projects"],
        summary: "Read a public project description page",
        description:
          "Returns one page of up to 32,768 Unicode characters of a public project's description, without authentication. Use it when the board leaves out a long description (`descriptionDeferred` is true). Start at `offset` 0, then pass each page's `nextOffset` and the first page's `version` until `nextOffset` is null. The project must be public and its workspace not archived.",
        security: [],
        request: {
          params: z.object({
            id: z.string().openapi({
              description: "ID of the public project.",
              example: "cef5d6uaajgxwpe38vkp4khl",
            }),
          }),
          query: descriptionPageQuery,
        },
        responses: {
          200: jsonResponse(
            "Public project description page",
            descriptionPageSchema,
          ),
          400: errorResponse("Invalid `offset` or `version`"),
          404: errorResponse(
            "Project not found, not public, or its workspace is archived",
          ),
          409: errorResponse(
            "The description changed since `version` was issued, or the project is no longer public",
          ),
          503: errorResponse("Description request timed out; retry later"),
        },
      }),
      async (c) =>
        c.json(
          await getPublicProjectDescriptionPage(
            c.req.valid("param").id,
            c.req.valid("query"),
          ),
          200,
        ),
      validationHookWithMessage("Invalid description cursor"),
    )
    .openapi(
      createRoute({
        method: "get",
        operationId: "getPublicTaskDescriptionPage",
        path: "/public-project/{id}/task/{taskId}/description",
        tags: ["Projects"],
        summary: "Read a public task description page",
        description:
          "Returns one page of up to 32,768 Unicode characters of a task's description on a public board, without authentication. Use it when the board leaves out a long description (`descriptionDeferred` is true). Start at `offset` 0, then pass each page's `nextOffset` and the first page's `version` until `nextOffset` is null. The task must belong to the project, and the project must be public and its workspace not archived.",
        security: [],
        request: {
          params: z.object({
            id: z.string().openapi({
              description: "ID of the public project.",
              example: "cef5d6uaajgxwpe38vkp4khl",
            }),
            taskId: z.string().openapi({
              description: "ID of a task in the public project.",
              example: "bkh59p9dpz3efjy7e59v55jd",
            }),
          }),
          query: descriptionPageQuery,
        },
        responses: {
          200: jsonResponse(
            "Public task description page",
            descriptionPageSchema,
          ),
          400: errorResponse("Invalid `offset` or `version`"),
          404: errorResponse(
            "Task not found in the project, the project is not public, or its workspace is archived",
          ),
          409: errorResponse(
            "The description changed since `version` was issued, or the project is no longer public",
          ),
          503: errorResponse("Description request timed out; retry later"),
        },
      }),
      async (c) => {
        const { id, taskId } = c.req.valid("param");
        return c.json(
          await getDescriptionPage(taskId, {
            ...c.req.valid("query"),
            publicProjectId: id,
          }),
          200,
        );
      },
      validationHookWithMessage("Invalid description cursor"),
    );

  api.route("/calendar-feed", publicCalendarFeed);
  // Typed Quills clients use QuillsPublicRouters via quillsClient; returning quillsPublicApi
  // forces ReturnType<typeof createApp> to expand Hono's MergeSchemaPath across all Quills routes.
  api.route("/quills-public", quillsPublic);

  const tangledWebhookApi = api.route("/tangled-integration", tangledWebhook);

  api.post("/github-integration/webhook", handleGithubWebhookRoute);

  api.post(
    "/gitea-integration/webhook/:integrationId",
    handleGiteaWebhookRoute,
  );

  api.post(
    "/gitlab-integration/webhook/:integrationId",
    handleGitlabWebhookRoute,
  );

  api.get("/plugins/:pluginId/assets/*", servePluginAsset);
  api.all("/plugins/:pluginId/webhooks/*", dispatchPluginWebhook);

  api.post(
    "/auth/oauth2/backchannel-logout/custom",
    noStore,
    boundedRequestBody(MAX_LOGOUT_REQUEST_BYTES),
    handleBackchannelLogoutRoute,
  );

  const invitationPublicApi = api.get("/invitation/public/:id", async (c) => {
    const { id } = c.req.param();
    const result = await getInvitationDetails(id);
    return c.json(result);
  });

  return { publicProjectApi, invitationPublicApi, tangledWebhookApi };
}
