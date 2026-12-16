import { and, eq } from "drizzle-orm";
import { apiRouter, type BaseVariables, z } from "../../openapi";
import { replyFollowUps } from "../../database/quills/schema/reply-follow-ups";
import {
  defineQuillsRoute,
  type Database,
  type QuillsActor,
} from "../framework/define-route";
import { memberUserIds } from "../framework/platform-reads";
import {
  actionsInput,
  actionSchema,
  actionTypes,
  actionView,
  maxActions,
  PRESETS,
} from "./conversation-action-schema";
import { loadActionTargets } from "./conversation-action-targets";
import { conflict } from "./conversation-model";
import { PRIORITIES } from "./ticket-view";

const path = "/conversations/reply-follow-ups";
const maxPresets = 10;
const name = z.string().trim().min(1).max(80).openapi({
  description: "Personal preset name, 1 to 80 characters.",
  example: "Escalate",
});
const version = z.number().int().min(0).max(2147483646).openapi({
  description: "Current revision. Zero before the first save.",
  example: 0,
});
const defaultName = name.nullable().openapi({
  description:
    "Name of the preset to run by default, or null to disable the default.",
  example: null,
});
const settings = z
  .object({
    version,
    defaultName,
    presets: z
      .array(
        z.object({
          name,
          actions: actionsInput
            .min(1)
            .openapi({ description: "One to 20 ordered actions." }),
        }),
      )
      .max(maxPresets)
      .openapi({
        description:
          "Up to ten personal presets with unique names. Send an empty list to remove them all.",
      }),
  })
  .refine((input) => {
    const names = new Set(input.presets.map((p) => p.name));
    return (
      names.size === input.presets.length &&
      (input.defaultName === null || names.has(input.defaultName))
    );
  }, "Use unique preset names and choose an existing default");
const response = z.object({
  version,
  defaultName,
  presets: z
    .array(
      z.object({
        name,
        actions: z
          .array(actionSchema)
          .openapi({ description: "Actions in execution order." }),
      }),
    )
    .openapi({ description: "Only the caller's presets in this workspace." }),
  actionTypes: z.array(z.enum(actionTypes)).openapi({
    description: "Supported action types in picker order.",
    example: ["set_priority", "close"],
  }),
  priorities: z.array(z.enum(PRIORITIES)).openapi({
    description: "Supported priority values.",
    example: ["low", "high"],
  }),
  snoozePresets: z.array(z.enum(PRESETS)).openapi({
    description: "Supported snooze intervals.",
    example: ["tomorrow"],
  }),
  maxActions: z.number().int().openapi({
    description: "Maximum actions per reply.",
    example: maxActions,
  }),
  maxPresets: z.number().int().openapi({
    description: "Maximum saved presets per teammate.",
    example: maxPresets,
  }),
});

type Settings = Pick<
  typeof replyFollowUps.$inferSelect,
  "version" | "presets" | "defaultName"
>;
const view = (row: Settings) => ({
  ...row,
  presets: row.presets.map((p) => ({
    name: p.name,
    actions: p.actions.map(actionView),
  })),
  actionTypes,
  priorities: [...PRIORITIES],
  snoozePresets: [...PRESETS],
  maxActions,
  maxPresets,
});

export async function readFollowUps(
  db: Database,
  actor: QuillsActor,
): Promise<Settings> {
  const [row] = await db
    .select({
      version: replyFollowUps.version,
      presets: replyFollowUps.presets,
      defaultName: replyFollowUps.defaultName,
    })
    .from(replyFollowUps)
    .where(eq(replyFollowUps.principalId, actor.principalId))
    .limit(1);
  return row ?? { version: 0, presets: [], defaultName: null };
}

const get = defineQuillsRoute({
  method: "get",
  path,
  operationId: "getQuillsReplyFollowUps",
  summary: "Get my reply actions and presets",
  description:
    "Returns the supported inbox actions, limits, personal presets and default for the current teammate in this workspace. Requires the update permission.",
  action: "update",
  response,
  responseDescription:
    "The caller's reply action settings and available actions",
  handler: async ({ db, actor }) => view(await readFollowUps(db, actor)),
});

// A retired target must not prevent disabling the default or deleting another preset.
function changedActions(previous: Settings, next: z.output<typeof settings>) {
  const saved = new Map(
    previous.presets.map((p) => [
      p.name,
      JSON.stringify(actionsInput.parse(p.actions)),
    ]),
  );
  return next.presets.flatMap((p) => {
    const enabling =
      p.name === next.defaultName && p.name !== previous.defaultName;
    return enabling || saved.get(p.name) !== JSON.stringify(p.actions)
      ? p.actions
      : [];
  });
}

const put = defineQuillsRoute({
  method: "put",
  path,
  operationId: "updateQuillsReplyFollowUps",
  summary: "Save my reply presets and default",
  description:
    "Replaces only the caller's presets in this workspace. Send the last read version to prevent overwriting a concurrent change. Requires the update permission. Records reply_follow_ups.updated without preset names or values.",
  action: "update",
  body: settings,
  response,
  responseDescription: "The saved presets, default and new revision",
  errors: {
    404: "An action target does not exist in this workspace",
    409: "The version is stale or an attribute is archived",
  },
  event: ({ workspaceId }) => ({
    type: "reply_follow_ups.updated",
    entityType: "settings",
    entityId: workspaceId,
  }),
  load: ({ workspaceId, body }) =>
    body.presets.some((p) => p.actions.some((a) => a.type === "assign_agent"))
      ? memberUserIds(workspaceId)
      : Promise.resolve([]),
  handler: async ({ db, actor, body, loaded }) => {
    await loadActionTargets(
      db,
      loaded,
      changedActions(await readFollowUps(db, actor), body),
      "followUp",
    );
    const values = {
      version: body.version + 1,
      defaultName: body.defaultName,
      presets: body.presets,
    };
    const saved =
      body.version === 0
        ? await db
            .insert(replyFollowUps)
            .values({ ...values, principalId: actor.principalId })
            .onConflictDoNothing()
            .returning({ version: replyFollowUps.version })
        : await db
            .update(replyFollowUps)
            .set(values)
            .where(
              and(
                eq(replyFollowUps.principalId, actor.principalId),
                eq(replyFollowUps.version, body.version),
              ),
            )
            .returning({ version: replyFollowUps.version });
    if (!saved.length)
      throw conflict("Reload your reply presets and try again");
    return view(values);
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...get)
  .openapi(...put);
