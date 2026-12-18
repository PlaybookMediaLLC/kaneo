import { eq } from "drizzle-orm";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { notificationPreferences } from "../../database/quills/schema/notifications";
import { readSettingsKey } from "../feedback/settings-json";
import { defineQuillsRoute } from "../framework/define-route";

// The caller's own preferences. `read` is enough: a viewer controls what is sent to them.
// The stored matrix is `{ [type]: { inApp, email, push, slackDm } }`; the API lists it as one entry per type.
// Traced from jobs/preferences.ts (`wants`) and jobs/handlers/sweeps.ts (`sendTeammateDigests`).
const digestFrequencySchema = z.enum(["off", "hourly", "daily"]).openapi({
  description:
    "How often the caller's unread in-app notifications are summarized in a digest. `off`: no digest; `hourly`: at most once an hour; `daily`: at most once a day. A digest covers up to 25 unread, unarchived notifications created since the previous one, and is skipped when there are none or `emailMuted` is true.",
  example: "daily",
});
const typeDescription =
  "Notification type the override applies to, the same key as a notification's `type`, for example `comment_created`, `post_status_changed`, `conversation_assigned`, `ticket_assigned`, `note_mention` or `ticket_watch`.";
const channel = (name: string) => `Whether the caller gets this type ${name}.`;
const unset =
  "Null when the caller hasn't overridden this channel, so the workspace default applies, then the built-in default.";
const override = z
  .object({
    type: z
      .string()
      .min(1)
      .max(64)
      .openapi({
        description: `${typeDescription} Up to 64 characters.`,
        example: "comment_created",
      }),
    inApp: z
      .boolean()
      .optional()
      .openapi({
        description: `${channel("in the in-app inbox")} Omit to use the default.`,
        example: true,
      }),
    email: z
      .boolean()
      .optional()
      .openapi({
        description: `${channel("by email")} Omit to use the default.`,
        example: false,
      }),
    push: z
      .boolean()
      .optional()
      .openapi({
        description: `${channel("as a mobile push notification")} Omit to use the default.`,
        example: false,
      }),
    slackDm: z
      .boolean()
      .optional()
      .openapi({
        description: `${channel("as a Slack direct message")} Omit to use the default.`,
        example: false,
      }),
  })
  .strict()
  .openapi({
    description:
      "The caller's channel choices for one notification type. Other keys are refused.",
  });
const matrix = z.array(override).max(50).openapi({
  description:
    "Per-type channel overrides, up to 50. Replaces every saved override: types and channels left out go back to the defaults, and an empty list removes all overrides. When a type appears twice, the last entry wins.",
});
const preferences = z
  .object({
    emailStatusChange: z.boolean().openapi({
      description:
        "Whether the caller is emailed when a followed post's status changes (`post_status_changed`). Used only when neither the matrix nor the workspace defaults set the email channel for that type.",
      example: true,
    }),
    emailNewComment: z.boolean().openapi({
      description:
        "Whether the caller is emailed about new comments on followed posts (`comment_created`). Used only when neither the matrix nor the workspace defaults set the email channel for that type.",
      example: true,
    }),
    emailMuted: z.boolean().openapi({
      description:
        "Whether every notification email and the digest are turned off for the caller, whatever the other settings.",
      example: false,
    }),
    digestFrequency: digestFrequencySchema,
    matrix: z
      .array(
        z
          .object({
            type: z.string().openapi({
              description: typeDescription,
              example: "comment_created",
            }),
            inApp: z
              .boolean()
              .nullable()
              .openapi({
                description: `${channel("in the in-app inbox")} ${unset}`,
                example: true,
              }),
            email: z
              .boolean()
              .nullable()
              .openapi({
                description: `${channel("by email")} ${unset}`,
                example: false,
              }),
            push: z
              .boolean()
              .nullable()
              .openapi({
                description: `${channel("as a mobile push notification")} ${unset}`,
                example: null,
              }),
            slackDm: z
              .boolean()
              .nullable()
              .openapi({
                description: `${channel("as a Slack direct message")} ${unset}`,
                example: null,
              }),
          })
          .openapi({
            description:
              "The caller's saved overrides for one notification type.",
          }),
      )
      .openapi({
        description:
          "The caller's saved per-type channel overrides, one entry per type. Types that aren't listed use the workspace defaults, then the built-in defaults.",
      }),
  })
  .openapi("QuillsNotificationPreferences", {
    description:
      "The caller's own notification settings in this workspace. For each type and channel, a matrix override wins, then the workspace default, then the built-in default: mentions and direct assignments on every channel; team routing, unassigned conversations and ticket watches in-app only; failing webhooks in-app and by email; other types in-app and by email, but not push or Slack. `emailMuted` stops email first.",
  });
type Stored = (typeof notificationPreferences.$inferSelect)["matrix"];
const columns = {
  emailStatusChange: notificationPreferences.emailStatusChange,
  emailNewComment: notificationPreferences.emailNewComment,
  emailMuted: notificationPreferences.emailMuted,
  digestFrequency: notificationPreferences.digestFrequency,
  matrix: notificationPreferences.matrix,
};
const view = (row: {
  emailStatusChange: boolean;
  emailNewComment: boolean;
  emailMuted: boolean;
  digestFrequency: "off" | "hourly" | "daily";
  matrix: Stored;
}) => ({
  ...row,
  matrix: Object.entries(row.matrix ?? {}).map(([type, cell]) => ({
    type,
    inApp: cell?.inApp ?? null,
    email: cell?.email ?? null,
    push: cell?.push ?? null,
    slackDm: cell?.slackDm ?? null,
  })),
});

const getPreferences = defineQuillsRoute({
  method: "get",
  path: "/notification-preferences",
  operationId: "getQuillsNotificationPreferences",
  summary: "Get the caller's Albus notification preferences",
  description:
    "Returns the caller's saved notification preferences. Before the caller saves any, returns defaults without saving them: both email flags on, email not muted, the workspace's default digest frequency (else `off`) and an empty matrix. Per-type workspace and built-in defaults apply when notifications are sent and aren't listed in `matrix`. Requires the `read` permission.",
  action: "read",
  response: preferences,
  responseDescription: "The caller's preferences",
  errors: { 403: "The caller lacks the `read` permission" },
  handler: async ({ db, actor }) => {
    const [row] = await db
      .select(columns)
      .from(notificationPreferences)
      .where(eq(notificationPreferences.principalId, actor.principalId));
    if (row) return view(row);
    const raw = await readSettingsKey(db, "metadata", "notificationDefaults");
    const rawDigest =
      raw && typeof raw === "object"
        ? (raw as { digestFrequency?: unknown }).digestFrequency
        : undefined;
    const digestFrequency: "off" | "hourly" | "daily" =
      rawDigest === "hourly" || rawDigest === "daily" ? rawDigest : "off";
    return view({
      emailStatusChange: true,
      emailNewComment: true,
      emailMuted: false,
      digestFrequency,
      matrix: null,
    });
  },
});

const updatePreferences = defineQuillsRoute({
  method: "patch",
  path: "/notification-preferences",
  operationId: "updateQuillsNotificationPreferences",
  summary: "Update the caller's Albus notification preferences",
  description:
    "Saves the caller's notification preferences; at least one field is required. Fields left out keep their saved value. On the first save they take the stored defaults instead: email flags on, email not muted, `digestFrequency` `off` (even when GET showed a workspace default) and no overrides. `matrix` replaces every saved override, so send all the types and channels to keep. Records no event, since these are the caller's own settings. Requires the `read` permission.",
  action: "read",
  body: z
    .object({
      emailStatusChange: z.boolean().optional().openapi({
        description:
          "Whether to email the caller when a followed post's status changes, when no override or workspace default decides. Omit to keep.",
        example: true,
      }),
      emailNewComment: z.boolean().optional().openapi({
        description:
          "Whether to email the caller about new comments on followed posts, when no override or workspace default decides. Omit to keep.",
        example: false,
      }),
      emailMuted: z.boolean().optional().openapi({
        description:
          "`true` turns off every notification email and the digest. Omit to keep.",
        example: false,
      }),
      digestFrequency: digestFrequencySchema.optional(),
      matrix: matrix.optional(),
    })
    .refine((value) => Object.keys(value).length > 0, "Nothing to update"),
  response: preferences,
  responseDescription: "The saved preferences",
  errors: { 403: "The caller lacks the `read` permission" },
  event: { none: "The caller's own preferences; no shared record changes." },
  handler: async ({ db, actor, body }) => {
    const fields = {
      emailStatusChange: body.emailStatusChange,
      emailNewComment: body.emailNewComment,
      emailMuted: body.emailMuted,
      digestFrequency: body.digestFrequency,
      matrix:
        body.matrix &&
        Object.fromEntries(
          body.matrix.map(({ type, inApp, email, push, slackDm }) => [
            type,
            { inApp, email, push, slackDm },
          ]),
        ),
    };
    let insertDigest = body.digestFrequency;
    if (insertDigest === undefined) {
      const raw = await readSettingsKey(db, "metadata", "notificationDefaults");
      const rawDigest =
        raw && typeof raw === "object"
          ? (raw as { digestFrequency?: unknown }).digestFrequency
          : undefined;
      if (rawDigest === "hourly" || rawDigest === "daily") {
        insertDigest = rawDigest;
      }
    }
    const [row] = await db
      .insert(notificationPreferences)
      .values({
        principalId: actor.principalId,
        ...fields,
        ...(insertDigest !== undefined
          ? { digestFrequency: insertDigest }
          : {}),
      })
      .onConflictDoUpdate({
        target: [
          notificationPreferences.workspaceId,
          notificationPreferences.principalId,
        ],
        set: { ...fields, updatedAt: new Date() },
      })
      .returning(columns);
    return view(row!);
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...getPreferences)
  .openapi(...updatePreferences);
