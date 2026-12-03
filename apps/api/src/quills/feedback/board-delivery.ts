import { and, eq, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { boards } from "../../database/quills/schema/boards";
import { defineQuillsRoute } from "../framework/define-route";
import { taskTarget } from "../framework/platform-reads";
import {
  deliveryInput,
  deliveryOf,
  deliveryView,
  taskFailureMessages,
} from "../integrations/post-task";
import { checkTaskSyncStatus } from "../integrations/task-sync";
import { findBoard, loadProjects } from "./visibility";

// A board's delivery project and task rule (RFC 0005, phase 2, decisions 1, 4 and 5). It lives in
// boards.settings.delivery, not in board_projects: a project link hides the board from teammates who
// cannot open the project, and the delivery choice must never change who sees the board.

const params = z.object({
  boardId: flexibleToTypeIdSchema("board").openapi({
    description: "Board ID",
    example: "board_01jd3k8m2q5r7t9v1w3x5y7z9a",
  }),
});
const errors = {
  403: "The caller cannot create tasks in the project",
  404: "Board, project or trigger status not found, or the board is deleted or linked only to projects the caller cannot open",
  409: "The project is archived, the column does not exist in the project, or the workspace plan does not include task creation",
} as const;
const settingsEvent = (input: { params: { boardId: string } }) => ({
  type: "board.settings_updated" as const,
  entityType: "board" as const,
  entityId: input.params.boardId,
  payload: { fields: "delivery" },
});

const setDelivery = defineQuillsRoute({
  method: "put",
  path: "/boards/{boardId}/delivery",
  operationId: "setQuillsBoardDelivery",
  summary: "Set a board's delivery project and task rule",
  description:
    "Sets the project that receives the board's tasks, the column and priority of new tasks, and an optional trigger status. Replaces any earlier delivery settings and keeps the board's other settings. It does not change who sees the board. With a trigger status, a teammate who moves a request of the board to that status gets a task created as them. Requires the `quills:manage_settings` permission and `task:create` in the project, which must be a live project of this workspace. Records a `board.settings_updated` event.",
  action: "manage_settings",
  native: { task: ["create"] },
  params,
  body: deliveryInput,
  response: deliveryView.unwrap(),
  responseDescription: "The delivery settings",
  errors,
  event: settingsEvent,
  project: ({ body }) => body.projectId,
  load: async (input) => {
    const target = await taskTarget(
      input.workspaceId,
      input.userId,
      input.body.projectId,
      input.body.columnId,
    );
    if ("reason" in target)
      throw new HTTPException(target.reason === "forbidden" ? 403 : 409, {
        message: taskFailureMessages[target.reason],
      });
    return loadProjects(input);
  },
  handler: async ({ db, params, body, loaded: projects }) => {
    const board = await findBoard(db, params.boardId, projects);
    await checkTaskSyncStatus(db, body.triggerStatusId);
    const delivery = {
      projectId: body.projectId,
      columnId: body.columnId,
      priority: body.priority,
      triggerStatusId: body.triggerStatusId,
    };
    // jsonb || merges in one statement, so a parallel write of another key is kept.
    const [row] = await db
      .update(boards)
      .set({
        settings: sql`${boards.settings} || ${JSON.stringify({ delivery })}::jsonb`,
        updatedAt: new Date(),
      })
      .where(eq(boards.id, board.id))
      .returning({ settings: boards.settings });
    return deliveryOf(row!.settings)!;
  },
});

const clearDelivery = defineQuillsRoute({
  method: "delete",
  path: "/boards/{boardId}/delivery",
  operationId: "clearQuillsBoardDelivery",
  summary: "Remove a board's delivery project and task rule",
  description:
    "Removes the board's delivery project, task settings and trigger status, so no more tasks are created from the board's requests. Existing tasks and links stay. Safe to repeat: a board without delivery settings answers `changed: false`. Records a `board.settings_updated` event only when something was removed. Requires the `quills:manage_settings` permission.",
  action: "manage_settings",
  params,
  response: z.object({
    changed: z.boolean().openapi({
      description:
        "True when the board had delivery settings and they were removed; false when it had none",
    }),
  }),
  responseDescription: "Whether delivery settings were removed",
  errors: {
    404: "Board not found, deleted, or linked only to projects the caller cannot open",
  },
  event: (input, result) => result.changed && settingsEvent(input),
  load: loadProjects,
  handler: async ({ db, params, loaded: projects }) => {
    const board = await findBoard(db, params.boardId, projects);
    const [row] = await db
      .update(boards)
      .set({
        settings: sql`${boards.settings} - 'delivery'`,
        updatedAt: new Date(),
      })
      .where(and(eq(boards.id, board.id), sql`${boards.settings} ? 'delivery'`))
      .returning({ id: boards.id });
    return { changed: Boolean(row) };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...setDelivery)
  .openapi(...clearDelivery);
