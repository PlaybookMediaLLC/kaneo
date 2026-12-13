import { and, eq, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";

import db from "../../database";
import {
  customFieldDefinitionTable,
  customFieldValueTable,
  taskTable,
} from "../../database/schema";
import {
  isCustomFieldValueEmpty,
  validateCustomFieldValue,
} from "../../task/validate-task-fields";
import {
  findNewHiddenPicks,
  isChoiceType,
  readHiddenOptions,
  readOptions,
} from "../choice-options";

type CustomFieldType =
  | "number"
  | "boolean"
  | "date"
  | "dropdown"
  | "multiselect";

async function setCustomFieldValue(
  taskId: string,
  fieldId: string,
  value: string,
) {
  const [task] = await db
    .select({
      projectId: taskTable.projectId,
    })
    .from(taskTable)
    .where(eq(taskTable.id, taskId))
    .limit(1);

  if (!task) {
    throw new HTTPException(404, {
      message: "Task not found",
    });
  }

  const [field] = await db
    .select()
    .from(customFieldDefinitionTable)
    .where(eq(customFieldDefinitionTable.id, fieldId))
    .limit(1);

  if (!field || field.projectId !== task.projectId) {
    throw new HTTPException(404, {
      message: "Custom field not found",
    });
  }

  const normalizedValue = value.trim();
  const fieldType = field.type as CustomFieldType;

  if (isCustomFieldValueEmpty(normalizedValue, fieldType)) {
    if (field.required) {
      throw new HTTPException(400, {
        message: "This custom field is required",
      });
    }
  } else {
    const validationError = validateCustomFieldValue(
      normalizedValue,
      fieldType,
      field.name,
      field.options,
    );
    if (validationError) {
      throw new HTTPException(400, { message: validationError });
    }
  }

  const hidden = readHiddenOptions(
    field.hiddenOptions,
    readOptions(field.options),
  );
  if (isChoiceType(field.type) && hidden.length > 0) {
    const [current] = await db
      .select({ value: customFieldValueTable.value })
      .from(customFieldValueTable)
      .where(
        and(
          eq(customFieldValueTable.taskId, taskId),
          eq(customFieldValueTable.fieldId, fieldId),
        ),
      )
      .limit(1);
    if (
      findNewHiddenPicks(
        normalizedValue,
        current?.value ?? null,
        field.type,
        hidden,
      ).length > 0
    ) {
      throw new HTTPException(400, {
        message: "Hidden options can't be selected",
      });
    }
  }

  const [result] = await db
    .insert(customFieldValueTable)
    .values({
      taskId,
      fieldId,
      value: normalizedValue,
    })
    .onConflictDoUpdate({
      target: [customFieldValueTable.taskId, customFieldValueTable.fieldId],
      set: {
        value: sql`excluded.value`,
      },
    })
    .returning();

  return result;
}

export default setCustomFieldValue;
