import { brandText } from "@kaneo/branding";
import { z } from "../../openapi";

const selectOptionSchema = z.object({
  value: z.string().openapi({
    description: "Value stored when this option is chosen.",
    example: "daily",
  }),
  label: z.string().openapi({
    description: "Label shown for the option.",
    example: "Every day",
  }),
});

const fieldBase = {
  label: z.string().openapi({
    description: "Label shown for the setting.",
    example: "Reminder hour",
  }),
  description: z.string().optional().openapi({
    description:
      "Help text shown with the setting. Absent when the plugin gives none.",
    example: "Hour of the day, in UTC, to post the reminder.",
  }),
};

const placeholder = z.string().optional().openapi({
  description: "Placeholder text shown while the input is empty.",
  example: "#general",
});

const required = z.boolean().optional().openapi({
  description:
    "Whether the setting must have a value before the plugin can be turned on in a workspace. Absent means optional.",
  example: true,
});

const options = z.array(selectOptionSchema).readonly().openapi({
  description: "Choices the value must come from.",
});

export const pluginSettingFieldSchema = z
  .discriminatedUnion("type", [
    z.object({
      ...fieldBase,
      type: z.literal("text").openapi({
        description: "`text`: a string value.",
      }),
      placeholder,
      multiline: z.boolean().optional().openapi({
        description: "Whether the input is a multi-line text area.",
        example: false,
      }),
      required,
      default: z.string().optional().openapi({
        description: "Value used while the setting is unset.",
        example: "#standup",
      }),
    }),
    z.object({
      ...fieldBase,
      type: z.literal("secret").openapi({
        description:
          "`secret`: a string value that is stored but never returned; `configuredSecrets` reports whether it is set.",
      }),
      placeholder,
      required,
    }),
    z.object({
      ...fieldBase,
      type: z.literal("number").openapi({
        description: "`number`: a finite number.",
      }),
      min: z.number().optional().openapi({
        description: "Smallest allowed value.",
        example: 0,
      }),
      max: z.number().optional().openapi({
        description: "Largest allowed value.",
        example: 23,
      }),
      step: z.number().optional().openapi({
        description: "Increment the input moves in.",
        example: 1,
      }),
      required,
      default: z.number().optional().openapi({
        description: "Value used while the setting is unset.",
        example: 9,
      }),
    }),
    z.object({
      ...fieldBase,
      type: z.literal("boolean").openapi({
        description: "`boolean`: an on or off value.",
      }),
      default: z.boolean().optional().openapi({
        description:
          "Value used while the setting is unset. When absent, an unset boolean reads as `false`.",
        example: false,
      }),
    }),
    z.object({
      ...fieldBase,
      type: z.literal("select").openapi({
        description: "`select`: one value from `options`.",
      }),
      options,
      required,
      default: z.string().optional().openapi({
        description: "Option value used while the setting is unset.",
        example: "daily",
      }),
    }),
    z.object({
      ...fieldBase,
      type: z.literal("multiselect").openapi({
        description:
          "`multiselect`: a list of values from `options`, without duplicates.",
      }),
      options,
      default: z
        .array(z.string())
        .readonly()
        .optional()
        .openapi({
          description:
            "Option values used while the setting is unset. When absent, an unset multiselect reads as an empty list.",
          example: ["daily"],
        }),
    }),
  ])
  .openapi("PluginSettingField", {
    description:
      "A setting a plugin declares for workspaces, shown as a form field. `type` selects the field kind.",
  });

export const workspacePluginStateSchema = z
  .object({
    enabled: z.boolean().openapi({
      description:
        "Whether the plugin is on in the workspace. Until a workspace changes it, official plugins are on and other plugins are off.",
      example: true,
    }),
    settings: z.record(z.string(), z.unknown()).openapi({
      description:
        "Current settings values, keyed by setting key, with declared defaults filled in for unset settings. Secret fields are never returned.",
      example: { channel: "#standup", reminderHour: 9 },
    }),
    configuredSecrets: z.array(z.string()).openapi({
      description: "Keys of the secret settings that have a stored value.",
      example: ["apiToken"],
    }),
  })
  .openapi("WorkspacePluginState", {
    description: "A plugin's state and settings in one workspace.",
  });

export const pluginSchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the plugin, unique on this instance.",
      example: "acme-standup",
    }),
    name: z.string().openapi({
      description: "Display name of the plugin.",
      example: "Standup",
    }),
    packageName: z.string().openapi({
      description: "Name of the package the plugin was loaded from.",
      example: "@acme/standup-plugin",
    }),
    version: z.string().openapi({
      description: "Version of the installed plugin package.",
      example: "1.2.0",
    }),
    description: z.string().nullable().openapi({
      description: "Short description of the plugin. Null when it has none.",
      example: "Posts a daily standup reminder.",
    }),
    official: z.boolean().openapi({
      description: brandText(
        "Ships with Kaneo. Official plugins are enabled in every workspace until a workspace admin turns them off.",
      ),
      example: false,
    }),
    settings: z.record(z.string(), pluginSettingFieldSchema).openapi({
      description:
        "The workspace settings the plugin declares, keyed by setting key.",
    }),
    web: z
      .object({
        entry: z.string().openapi({
          description:
            "Path of the plugin's web script, relative to the API base URL, with the plugin version as the `v` query parameter.",
          example: "/plugins/acme-standup/assets/index.js?v=1.2.0",
        }),
        styles: z.string().nullable().openapi({
          description:
            "Path of the plugin's stylesheet, in the same form as `entry`. Null when the plugin has no stylesheet.",
          example: "/plugins/acme-standup/assets/style.css?v=1.2.0",
        }),
      })
      .nullable()
      .openapi({
        description:
          "Web bundle paths, relative to the API base URL. Null when the plugin has no web entry.",
      }),
    workspace: workspacePluginStateSchema.nullable(),
  })
  .openapi("Plugin", {
    description:
      "A plugin installed on this instance. `workspace` holds its state in the requested workspace, and is null unless `workspaceId` was given.",
  });

export const pluginListSchema = z
  .object({
    plugins: z.array(pluginSchema).openapi({
      description: "Every plugin installed on this instance.",
    }),
  })
  .openapi("PluginList", {
    description: "The plugins installed on this instance.",
  });

export const pluginSettingsErrorSchema = z
  .object({
    message: z.string().openapi({
      description:
        "Summary of the problem: `Some settings are invalid` or `Fill in the required settings before enabling this plugin`.",
      example: "Some settings are invalid",
    }),
    errors: z.record(z.string(), z.string()).openapi({
      description: "Error message per settings field.",
      example: { reminderHour: "Must be at most 23" },
    }),
  })
  .openapi("PluginSettingsError", {
    description: "Settings that failed validation, with a message per field.",
  });

export const pluginDataPurgeSchema = z
  .object({
    storage: z.number().int().openapi({
      description: "Rows deleted from the plugin's stored data.",
      example: 42,
    }),
    workspaces: z.number().int().openapi({
      description:
        "Rows deleted from the plugin's per-workspace state and settings.",
      example: 3,
    }),
  })
  .openapi("PluginDataPurge", {
    description: "How many rows a plugin data purge deleted.",
  });
