import { apiRouter, z, type BaseVariables } from "../../openapi";
import { readSettingsKey, writeSettingsKey } from "../feedback/settings-json";
import { defineQuillsRoute } from "../framework/define-route";

const channel = (name: string) =>
  `Whether ${name} is on for this notification type. Absent: no workspace default for the channel.`;
const channelOverride = z
  .object({
    type: z.string().min(1).max(64).openapi({
      description: "The notification type that the row sets defaults for",
      example: "ticket_assigned",
    }),
    inApp: z
      .boolean()
      .optional()
      .openapi({
        description: channel("the in-app notification"),
        example: true,
      }),
    email: z
      .boolean()
      .optional()
      .openapi({ description: channel("email"), example: true }),
    push: z
      .boolean()
      .optional()
      .openapi({ description: channel("mobile push"), example: false }),
    slackDm: z
      .boolean()
      .optional()
      .openapi({
        description: channel("the Slack direct message"),
        example: false,
      }),
  })
  .strict();

const defaultsSchema = z.object({
  digestFrequency: z.enum(["off", "hourly", "daily"]).default("off").openapi({
    description:
      "How often a teammate without saved preferences gets an email digest of unread notifications: off, hourly or daily",
    example: "daily",
  }),
  matrix: z.array(channelOverride).max(50).default([]).openapi({
    description:
      "Per-type channel defaults, one row per notification type. A teammate's own setting for a type and channel wins over the row.",
  }),
});

function readDefaults(raw: unknown) {
  if (!raw || typeof raw !== "object") {
    return { digestFrequency: "off" as const, matrix: [] };
  }
  const bag = raw as Record<string, unknown>;
  const digestFrequency: "off" | "hourly" | "daily" =
    bag.digestFrequency === "hourly"
      ? "hourly"
      : bag.digestFrequency === "daily"
        ? "daily"
        : "off";
  const matrixObj =
    bag.matrix && typeof bag.matrix === "object" && !Array.isArray(bag.matrix)
      ? (bag.matrix as Record<string, Record<string, boolean | undefined>>)
      : {};
  const matrix = Object.entries(matrixObj).map(([type, cell]) => ({
    type,
    ...(typeof cell?.inApp === "boolean" ? { inApp: cell.inApp } : {}),
    ...(typeof cell?.email === "boolean" ? { email: cell.email } : {}),
    ...(typeof cell?.push === "boolean" ? { push: cell.push } : {}),
    ...(typeof cell?.slackDm === "boolean" ? { slackDm: cell.slackDm } : {}),
  }));
  return { digestFrequency, matrix };
}

const getDefaults = defineQuillsRoute({
  method: "get",
  path: "/settings/notification-defaults",
  operationId: "getQuillsNotificationDefaults",
  summary: "Get the teammate notification defaults",
  description:
    "Returns the workspace-wide notification defaults. A default applies to a teammate who has not saved a personal setting for that notification type and channel. Requires the `read` permission.",
  action: "read",
  response: defaultsSchema,
  responseDescription: "Workspace notification defaults",
  handler: async ({ db }) =>
    readDefaults(await readSettingsKey(db, "metadata", "notificationDefaults")),
});

const setDefaults = defineQuillsRoute({
  method: "put",
  path: "/settings/notification-defaults",
  operationId: "setQuillsNotificationDefaults",
  summary: "Set the teammate notification defaults",
  description:
    "Replaces the workspace-wide notification defaults; omitted fields reset to off and an empty matrix. Teammates' personal notification preferences are not changed. Requires the `manage_settings` permission. Records a `settings.notification_defaults_updated` event.",
  action: "manage_settings",
  body: defaultsSchema,
  response: defaultsSchema,
  responseDescription: "The saved workspace notification defaults",
  event: ({ workspaceId }) => ({
    type: "settings.notification_defaults_updated",
    entityType: "settings",
    entityId: workspaceId,
  }),
  handler: async ({ db, body }) => {
    const stored = {
      digestFrequency: body.digestFrequency,
      matrix: Object.fromEntries(
        body.matrix.map(({ type, inApp, email, push, slackDm }) => [
          type,
          { inApp, email, push, slackDm },
        ]),
      ),
    };
    await writeSettingsKey(
      db,
      "metadata",
      "notificationDefaults",
      () => stored,
    );
    return readDefaults(stored);
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...getDefaults)
  .openapi(...setDefaults);
