import { responseTimestamp, z } from "../openapi";

const fieldTypeDescription =
  "Value type of the field: `text`, `number`, `date`, `dropdown`, `boolean` or `multiselect`.";

const fieldOptionsDescription =
  "Options of a `dropdown` or `multiselect` field, as an array of strings in display order. Null for other types.";

export const customFieldDefinitionSchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the custom field definition.",
      example: "ga74wz2otc2lghrx19chi8ni",
    }),
    projectId: z.string().openapi({
      description: "ID of the project the field belongs to.",
      example: "cef5d6uaajgxwpe38vkp4khl",
    }),
    name: z.string().openapi({
      description: "Display name of the field.",
      example: "Priority level",
    }),
    type: z.string().openapi({
      description: fieldTypeDescription,
      example: "dropdown",
    }),
    required: z.boolean().openapi({
      description: "Whether every task must have a value.",
      example: false,
    }),
    defaultValue: z.string().nullable().openapi({
      description:
        "Value new tasks start with, in the field type's format. Null when there is no default.",
      example: "Medium",
    }),
    options: z
      .unknown()
      .nullable()
      .openapi({
        description: fieldOptionsDescription,
        example: ["Low", "Medium", "High"],
      }),
    hiddenOptions: z.array(z.string()).openapi({
      description:
        "Options no longer offered for new selections. Tasks that already use them keep them.",
      example: [],
    }),
    position: z.number().openapi({
      description:
        "Sort position of the field within the project, in ascending order.",
      example: 1,
    }),
    createdAt: responseTimestamp.openapi({
      description: "Time the field was created, in UTC.",
      example: "2026-11-02T14:05:00.000Z",
    }),
    updatedAt: responseTimestamp.openapi({
      description: "Time the field was last changed, in UTC.",
      example: "2026-11-20T09:30:00.000Z",
    }),
  })
  .openapi("CustomFieldDefinition", {
    description: "A custom field that tasks in a project can have a value for.",
  });

export const customFieldDefinitionListSchema = z.array(
  customFieldDefinitionSchema,
);

export const customFieldValueSchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the custom field value.",
      example: "d90zj9vs2cbgp4twt50q5aps",
    }),
    taskId: z.string().openapi({
      description: "ID of the task the value belongs to.",
      example: "bkh59p9dpz3efjy7e59v55jd",
    }),
    fieldId: z.string().openapi({
      description: "ID of the custom field definition.",
      example: "ga74wz2otc2lghrx19chi8ni",
    }),
    value: z.string().nullable().openapi({
      description:
        "Stored value as a string in the field type's format; multiselect values are a JSON array. Null or an empty string when the task has no value.",
      example: "High",
    }),
    fieldName: z.string().openapi({
      description: "Display name of the field.",
      example: "Priority level",
    }),
    fieldPosition: z.number().openapi({
      description: "Sort position of the field within the project.",
      example: 1,
    }),
    fieldType: z.string().openapi({
      description: fieldTypeDescription,
      example: "dropdown",
    }),
    fieldOptions: z
      .unknown()
      .nullable()
      .openapi({
        description: fieldOptionsDescription,
        example: ["Low", "Medium", "High"],
      }),
  })
  .openapi("CustomFieldValue", {
    description: "A task's value for a custom field, with the field's details.",
  });

export const customFieldValueListSchema = z.array(customFieldValueSchema);

export const customFieldFilterValuesSchema = z
  .object({
    fieldId: z.string().openapi({
      description: "ID of the custom field definition.",
      example: "ga74wz2otc2lghrx19chi8ni",
    }),
    fieldName: z.string().openapi({
      description: "Display name of the field.",
      example: "Priority level",
    }),
    fieldType: z.string().openapi({
      description: fieldTypeDescription,
      example: "dropdown",
    }),
    values: z.array(z.string()).openapi({
      description:
        "Distinct non-empty values that tasks in the project currently have for the field, as stored. Empty when no task has a value.",
      example: ["High", "Medium"],
    }),
  })
  .openapi("CustomFieldFilterValues", {
    description: "Values in use for one custom field, for building filters.",
  });

export const customFieldFilterValuesListSchema = z.array(
  customFieldFilterValuesSchema,
);

export const setCustomFieldValueResponseSchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the custom field value.",
      example: "d90zj9vs2cbgp4twt50q5aps",
    }),
    taskId: z.string().openapi({
      description: "ID of the task.",
      example: "bkh59p9dpz3efjy7e59v55jd",
    }),
    fieldId: z.string().openapi({
      description: "ID of the custom field definition.",
      example: "ga74wz2otc2lghrx19chi8ni",
    }),
    value: z.string().nullable().openapi({
      description:
        "Stored value after trimming. An empty string clears the field.",
      example: "5",
    }),
  })
  .openapi("SetCustomFieldValueResponse", {
    description: "The task's stored value for the field.",
  });

export const reorderCustomFieldsResponseSchema = z
  .unknown()
  .openapi("ReorderCustomFieldsResponse", {
    description:
      "All custom field definitions of the project after the change, sorted by position.",
  });
