import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { z } from "../../openapi";
import { PRIORITIES } from "./ticket-view";
// Route-module helper: ../framework/define-route
export const PRESETS = ["until_reply", "tomorrow", "next_week"] as const;
const priorityDescription =
  "Priority to set. `none` clears it; `low`, `medium`, `high` and `urgent` go from lowest to highest.";
const presetDescription =
  "When the conversation wakes. `until_reply`: when the customer replies; `tomorrow`: 09:00 UTC the next day; `next_week`: 09:00 UTC seven days later.";
const actionType = (description: string) => ({
  description: `Action type. ${description}`,
});

const actionInput = z
  .discriminatedUnion("type", [
    z.object({
      type: z
        .literal("assign_agent")
        .openapi(
          actionType("`assign_agent`: assign the conversation to a teammate."),
        ),
      principalId: flexibleToTypeIdSchema("principal").openapi({
        description:
          "Principal ID of a current workspace member to assign. Accepts the TypeID or its UUID.",
        example: "principal_01m8rzdgxqecrb4117p85yxmdw",
      }),
    }),
    z.object({
      type: z
        .literal("assign_team")
        .openapi(
          actionType("`assign_team`: assign the conversation to a team."),
        ),
      teamId: flexibleToTypeIdSchema("team").openapi({
        description:
          "ID of a live team of this workspace. Accepts the TypeID or its UUID.",
        example: "team_01m8rzdgxqecrb411a33m7dten",
      }),
    }),
    z.object({
      type: z
        .literal("add_tag")
        .openapi(actionType("`add_tag`: add a tag to the conversation.")),
      tagId: flexibleToTypeIdSchema("conversation_tag").openapi({
        description:
          "ID of a live conversation tag of this workspace. Accepts the TypeID or its UUID.",
        example: "conversation_tag_01m8rzdgxpecrb40zvgem6jqmt",
      }),
    }),
    z.object({
      type: z
        .literal("set_priority")
        .openapi(
          actionType("`set_priority`: set the conversation's priority."),
        ),
      priority: z.enum(PRIORITIES).openapi({
        description: priorityDescription,
        example: "high",
      }),
    }),
    z.object({
      type: z
        .literal("snooze")
        .openapi(actionType("`snooze`: snooze the conversation.")),
      preset: z.enum(PRESETS).openapi({
        description: presetDescription,
        example: "tomorrow",
      }),
    }),
    z.object({
      type: z
        .literal("close")
        .openapi(actionType("`close`: close the conversation.")),
    }),
    z.object({
      type: z
        .literal("set_attribute")
        .openapi(
          actionType(
            "`set_attribute`: set a custom attribute on the conversation.",
          ),
        ),
      key: z.string().min(1).max(80).openapi({
        description:
          "Conversation attribute key to set, 1 to 80 characters. Reply follow-ups require a live definition.",
        example: "plan_tier",
      }),
      value: z
        .union([
          z.string().max(1000),
          z.number(),
          z.boolean(),
          z.array(z.string().max(200)).max(50),
          z.null(),
        ])
        .openapi({
          description:
            "Value to store: a string up to 1,000 characters, a number, a boolean, an array of up to 50 strings (up to 200 characters each), or null. Reply follow-ups check the field type.",
          example: "opt_3f6c2a9e-8b1d-4f7a-9c2e-5d4b7a1e0f93",
        }),
    }),
  ])
  .openapi({
    description:
      "One conversation action. `type` selects the action and its fields.",
  });
export const maxActions = 20;
export const actionsInput = z.array(actionInput).max(maxActions);
export type Actions = z.output<typeof actionsInput>;
export const actionTypes = actionInput.options.map(
  (option) => option.shape.type.value,
);

export const actionSchema = z
  .object({
    type: z.enum(actionTypes).openapi({
      description:
        "Action type. `assign_agent`: assign a teammate (`principalId`); `assign_team`: assign a team (`teamId`); `add_tag`: add a tag (`tagId`); `set_priority`: set the priority (`priority`); `snooze`: snooze (`preset`); `close`: close the conversation; `set_attribute`: set a custom attribute (`key` with `value` or `values`).",
      example: "add_tag",
    }),
    principalId: z.string().optional().openapi({
      description:
        "Principal ID (TypeID) of the teammate to assign. Only on `assign_agent`.",
      example: "principal_01m8rzdgxqecrb4117p85yxmdw",
    }),
    teamId: z.string().optional().openapi({
      description: "ID (TypeID) of the team to assign. Only on `assign_team`.",
      example: "team_01m8rzdgxqecrb411a33m7dten",
    }),
    tagId: z.string().optional().openapi({
      description: "ID (TypeID) of the tag to add. Only on `add_tag`.",
      example: "conversation_tag_01m8rzdgxpecrb40zvgem6jqmt",
    }),
    priority: z
      .enum(PRIORITIES)
      .optional()
      .openapi({
        description: `${priorityDescription} Only on \`set_priority\`.`,
        example: "high",
      }),
    preset: z
      .enum(PRESETS)
      .optional()
      .openapi({
        description: `${presetDescription} Only on \`snooze\`.`,
        example: "tomorrow",
      }),
    key: z.string().optional().openapi({
      description: "Conversation attribute key. Only on `set_attribute`.",
      example: "plan_tier",
    }),
    value: z
      .union([z.string(), z.number(), z.boolean()])
      .nullable()
      .optional()
      .openapi({
        description:
          "Single value to set. Only on `set_attribute` with a non-list value; null unsets.",
        example: "enterprise",
      }),
    /** A list value of set_attribute. */
    values: z
      .array(z.string())
      .optional()
      .openapi({
        description:
          "List value to set. Only on `set_attribute` with a list value, in place of `value`.",
        example: ["opt_3f6c2a9e-8b1d-4f7a-9c2e-5d4b7a1e0f93"],
      }),
  })
  .openapi({ description: "One conversation action." });

export const actionView = (
  action: import("../../database/quills/schema/macros").MacroAction,
): z.input<typeof actionSchema> => {
  if (action.type !== "set_attribute") return action;
  return Array.isArray(action.value)
    ? { type: action.type, key: action.key, values: action.value }
    : { type: action.type, key: action.key, value: action.value };
};
