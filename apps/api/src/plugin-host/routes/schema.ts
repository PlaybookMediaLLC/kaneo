import { PLUGIN_ID_PATTERN } from "@kaneo/plugin-sdk";
import { z } from "../../openapi";

export const listPluginsQuery = z.object({
  workspaceId: z.string().min(1).optional().openapi({
    description:
      "Include whether each plugin is enabled in this workspace, and its settings. Requires membership.",
    example: "cfklow33tpuxgpxko9nxqllg",
  }),
});

export const pluginDataParams = z.object({
  pluginId: z.string().regex(PLUGIN_ID_PATTERN).openapi({
    description:
      "The plugin's ID: lowercase letters, digits and dashes, like kaneo-plugin-task-progress.",
    example: "acme-standup",
  }),
});

export const pluginWorkspaceParams = z.object({
  pluginId: z.string().openapi({
    description: "ID of a plugin installed on this instance.",
    example: "acme-standup",
  }),
  workspaceId: z.string().openapi({
    description: "ID of the workspace.",
    example: "cfklow33tpuxgpxko9nxqllg",
  }),
});

export const updateWorkspacePluginBody = z
  .object({
    enabled: z.boolean().optional().openapi({
      description:
        "Whether the plugin is on in the workspace. `true` fails unless every required setting has a value. Omitted keeps the current state; a workspace that never set it has official plugins on and other plugins off.",
      example: true,
    }),
    settings: z
      .record(z.string(), z.unknown())
      .optional()
      .openapi({
        description:
          "Settings to change. Omitted settings keep their stored value. Use null to clear optional settings.",
        example: { channel: "#standup", reminderHour: 9 },
      }),
  })
  .openapi("UpdateWorkspacePlugin", {
    description:
      "Changes to a plugin's state in one workspace. Settings are checked against the types, options and limits the plugin declares, and keys the plugin does not declare are dropped.",
  });
