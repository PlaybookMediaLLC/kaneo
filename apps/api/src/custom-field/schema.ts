import { z } from "../openapi";

export const projectIdParam = z.object({
  projectId: z.string().openapi({
    description: "ID of the project.",
    example: "cef5d6uaajgxwpe38vkp4khl",
  }),
});

export const taskIdParam = z.object({
  taskId: z.string().openapi({
    description: "ID of the task.",
    example: "bkh59p9dpz3efjy7e59v55jd",
  }),
});

export const customFieldIdParam = z.object({
  id: z.string().openapi({
    description: "ID of the custom field definition.",
    example: "ga74wz2otc2lghrx19chi8ni",
  }),
});

const customFieldTypeDescription =
  "Value type: `text` (free text), `number` (a finite decimal number), `date` (`YYYY-MM-DD` or an ISO 8601 timestamp), `dropdown` (one option), `boolean` (`true` or `false`), or `multiselect` (a JSON array of options).";

const customFieldType = z.enum([
  "text",
  "number",
  "date",
  "dropdown",
  "boolean",
  "multiselect",
]);

export const createCustomFieldBody = z.object({
  projectId: z.string().openapi({
    description: "ID of the project to add the field to.",
    example: "cef5d6uaajgxwpe38vkp4khl",
  }),
  name: z.string().openapi({
    description: "Display name of the field. Cannot be blank.",
    example: "Story points",
  }),
  type: customFieldType.openapi({
    description: customFieldTypeDescription,
    example: "number",
  }),
  required: z.boolean().optional().default(false).openapi({
    description:
      "Whether every task must have a value. Defaults to false. A required field needs a default value.",
    example: false,
  }),
  defaultValue: z.string().optional().openapi({
    description:
      "Value new tasks start with, written in the field type's format. When set, existing tasks in the project that have no value get it too.",
    example: "3",
  }),
  options: z
    .array(z.string())
    .optional()
    .openapi({
      description:
        "Options for `dropdown` and `multiselect` fields, in display order. A dropdown needs at least one option and a multiselect at least two distinct ones.",
      example: ["Low", "Medium", "High"],
    }),
});

export const updateCustomFieldBody = z.object({
  name: z.string().optional().openapi({
    description: "New name for the field. Cannot be blank.",
    example: "Story points",
  }),
  type: customFieldType.optional().openapi({
    description:
      "Only `dropdown` and `multiselect` can switch between each other. Task values are converted, and switching to `dropdown` is rejected while a task has more than one option picked. Any other type change is rejected.",
    example: "multiselect",
  }),
  required: z.boolean().optional().openapi({
    description:
      "Whether every task must have a value. Turning it on needs a default, which fills tasks that have no value yet.",
    example: true,
  }),
  defaultValue: z.string().nullable().optional().openapi({
    description:
      "Value new tasks start with. Send `null` or an empty string to clear it. Multiselect defaults are a JSON array of options.",
    example: "Medium",
  }),
  options: z
    .array(z.string())
    .optional()
    .openapi({
      description:
        "The full option list for dropdown and multiselect fields, in display order. Adding and reordering options is always allowed. Removing or renaming an option that a task still uses is rejected with 400, so task values are never changed silently.",
      example: ["Low", "Medium", "High", "Urgent"],
    }),
  hiddenOptions: z
    .array(z.string())
    .optional()
    .openapi({
      description:
        "Options to retire without removing them: tasks keep their existing selections, but hidden options can't be picked anew or used as the default. Must be a subset of `options`. Omit to keep the current hidden options that are still options.",
      example: ["Low"],
    }),
});

export const reorderCustomFieldsBody = z.object({
  fields: z
    .array(
      z.object({
        id: z.string().openapi({
          description: "ID of a custom field in the project.",
          example: "ga74wz2otc2lghrx19chi8ni",
        }),
        position: z.number().openapi({
          description:
            "New position of the field. Fields are listed in ascending position order.",
          example: 1,
        }),
      }),
    )
    .openapi({
      description:
        "Fields to move with their new positions. Fields not listed keep their positions. All updates apply in one transaction.",
    }),
});

export const setCustomFieldValueBody = z.object({
  taskId: z.string().openapi({
    description: "ID of the task.",
    example: "bkh59p9dpz3efjy7e59v55jd",
  }),
  fieldId: z.string().openapi({
    description: "ID of a custom field in the task's project.",
    example: "ga74wz2otc2lghrx19chi8ni",
  }),
  value: z.string().openapi({
    description:
      'New value as a string in the field type\'s format, such as `5`, `true`, `2026-12-15`, `High` or `["High","Urgent"]`. Leading and trailing spaces are trimmed. An empty string clears an optional field. Hidden options cannot be newly selected.',
    example: "5",
  }),
});
