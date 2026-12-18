import { apiRouter, z, type BaseVariables } from "../../openapi";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import { someField } from "./schemas";
import { readSettingsKey, writeSettingsKey } from "./settings-json";

// Stored in settings.metadata under this key, as in Quackback's settings.changelog.ts.
const KEY = "changelogSettings";
const audience = z.enum(["public", "authenticated"]).openapi({
  description:
    "Who can read the portal changelog. `public`: anyone, signed in or not. `authenticated`: signed-in customers only. Defaults to `public`.",
});
const autoSubscribeDescription =
  "Whether customers identified through the widget are subscribed to the changelog automatically. A customer who unsubscribed is never subscribed again. Defaults to true.";
const emailsDisabledDescription =
  "Changelog email preference. It is stored and returned, but it does not stop the shipped notices sent when an entry is published; use `notify` on the entry for that. Defaults to false.";
const widgetAutoOpenDescription =
  "The widget opens the newest unread entry on a customer's next visit, once. Off by default.";
const widgetAnnouncementStyle = z.enum(["card", "whisper", "none"]).openapi({
  description:
    "How the launcher announces a new unread entry while closed: `card` shows a visual release card, `whisper` shows a single-line title bubble, and `none` stays silent. Defaults to `card`.",
});
const stored = z
  .object({
    audience,
    collaborationDisabled: z.boolean(),
    autoSubscribe: z.boolean(),
    emailsDisabled: z.boolean(),
    widgetAutoOpen: z.boolean(),
    widgetAnnouncementStyle,
  })
  .partial();
const response = z
  .object({
    audience,
    collaborationDisabled: z.boolean().openapi({
      description:
        "Stored collaboration flag. Defaults to false; the update operation does not change it.",
    }),
    autoSubscribe: z
      .boolean()
      .openapi({ description: autoSubscribeDescription }),
    emailsDisabled: z.boolean().openapi({
      description: emailsDisabledDescription,
    }),
    widgetAutoOpen: z.boolean().openapi({
      description: widgetAutoOpenDescription,
    }),
    widgetAnnouncementStyle,
  })
  .openapi("QuillsChangelogSettings");
const DEFAULTS: z.output<typeof response> = {
  audience: "public",
  collaborationDisabled: false,
  autoSubscribe: true,
  emailsDisabled: false,
  widgetAutoOpen: false,
  widgetAnnouncementStyle: "card",
};
/** Stored values over the defaults; an invalid stored value reads as the default. */
const resolve = (value: unknown) => ({
  ...DEFAULTS,
  ...stored.safeParse(value).data,
});

/** Whether the widget opens the newest unread entry on a customer's next visit (#108). */
export const widgetAutoOpen = async (db: Database) =>
  resolve(await readSettingsKey(db, "metadata", KEY)).widgetAutoOpen;

/** The workspace's launcher announcement preferences for unread changelog entries. */
export const widgetAnnouncementSettings = async (db: Database) => {
  const resolved = resolve(await readSettingsKey(db, "metadata", KEY));
  return {
    widgetAutoOpen: resolved.widgetAutoOpen,
    widgetAnnouncementStyle: resolved.widgetAnnouncementStyle,
  };
};

const getSettings = defineQuillsRoute({
  method: "get",
  path: "/changelog/settings",
  operationId: "getQuillsChangelogSettings",
  summary: "Get changelog settings",
  description:
    "Returns the workspace's changelog settings. Settings that were never set, or whose stored value is invalid, read as their defaults. Requires the `quills:read` permission.",
  action: "read",
  response,
  responseDescription: "Changelog settings with defaults applied",
  handler: async ({ db }) =>
    resolve(await readSettingsKey(db, "metadata", KEY)),
});

const updateSettings = defineQuillsRoute({
  method: "patch",
  path: "/changelog/settings",
  operationId: "updateQuillsChangelogSettings",
  summary: "Update changelog settings",
  description:
    "Changes the changelog settings that are sent and keeps the others; send at least one. Other workspace settings are not touched. Requires the `quills:manage_settings` permission. Records a `settings.changelog_updated` event.",
  action: "manage_settings",
  body: z
    .object({
      audience: audience.optional(),
      autoSubscribe: z
        .boolean()
        .optional()
        .openapi({ description: autoSubscribeDescription }),
      emailsDisabled: z
        .boolean()
        .optional()
        .openapi({ description: emailsDisabledDescription }),
      widgetAutoOpen: z
        .boolean()
        .optional()
        .openapi({ description: widgetAutoOpenDescription }),
      widgetAnnouncementStyle: widgetAnnouncementStyle.optional(),
    })
    .refine(someField, "Change at least one field"),
  response,
  responseDescription: "The updated changelog settings",
  errors: {
    409: "The workspace's stored settings are not a JSON object, so they cannot be merged",
  },
  event: (_input, result) => ({
    type: "settings.changelog_updated",
    entityType: "settings",
    entityId: "changelog",
    payload: {
      audience: result.audience,
      autoSubscribe: String(result.autoSubscribe),
      emailsDisabled: String(result.emailsDisabled),
      widgetAutoOpen: String(result.widgetAutoOpen),
      widgetAnnouncementStyle: result.widgetAnnouncementStyle,
    },
  }),
  handler: async ({ db, body }) => {
    const changes = Object.fromEntries(
      Object.entries({
        audience: body.audience,
        autoSubscribe: body.autoSubscribe,
        emailsDisabled: body.emailsDisabled,
        widgetAutoOpen: body.widgetAutoOpen,
        widgetAnnouncementStyle: body.widgetAnnouncementStyle,
      }).filter(([, value]) => value !== undefined),
    );
    return resolve(
      await writeSettingsKey(db, "metadata", KEY, (current) => ({
        ...(current && typeof current === "object" ? current : {}),
        ...changes,
      })),
    );
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...getSettings)
  .openapi(...updateSettings);
