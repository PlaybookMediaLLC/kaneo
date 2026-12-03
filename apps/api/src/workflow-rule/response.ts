import { responseTimestamp, z } from "../openapi";

const ruleFields = {
  id: z.string().openapi({
    description: "ID of the workflow rule.",
    example: "vqjwk6a90kv81dixs3ndtyqd",
  }),
  projectId: z.string().openapi({
    description: "ID of the project the rule belongs to.",
    example: "cef5d6uaajgxwpe38vkp4khl",
  }),
  integrationType: z.string().openapi({
    description:
      "Integration whose events the rule handles: `github`, `gitlab`, `gitea` or `tangled`.",
    example: "github",
  }),
  eventType: z.string().openapi({
    description:
      "Integration event that triggers the rule: `branch_push`, `pr_opened`, `pr_merged`, `issue_opened`, `issue_closed` or `issue_reopened`.",
    example: "pr_merged",
  }),
  columnId: z.string().openapi({
    description: "ID of the column tasks are moved to when the event fires.",
    example: "m4e9zz9dn4huwwyxp542ewhm",
  }),
  createdAt: responseTimestamp.openapi({
    description: "Time the rule was created, in UTC.",
    example: "2026-10-03T12:15:00.000Z",
  }),
  updatedAt: responseTimestamp.openapi({
    description:
      "Time the rule was last changed, such as a new target column, in UTC.",
    example: "2026-11-20T09:30:00.000Z",
  }),
};

export const workflowRuleSchema = z
  .object({
    id: ruleFields.id,
    projectId: ruleFields.projectId,
    integrationType: ruleFields.integrationType,
    eventType: ruleFields.eventType,
    columnId: ruleFields.columnId,
    columnName: z.string().nullable().openapi({
      description:
        "Display name of the target column. Null when the column cannot be found.",
      example: "Done",
    }),
    columnSlug: z.string().nullable().openapi({
      description:
        "Slug of the target column, which becomes the task's status. Null when the column cannot be found.",
      example: "done",
    }),
    createdAt: ruleFields.createdAt,
    updatedAt: ruleFields.updatedAt,
  })
  .openapi("WorkflowRule", {
    description:
      "A rule that moves a project's tasks to a column when an integration event fires, with the target column's name and slug.",
  });

export const workflowRuleListSchema = z.array(workflowRuleSchema);

export const workflowRuleRowSchema = z
  .object(ruleFields)
  .openapi("WorkflowRuleRow", {
    description: "A workflow rule as stored, without target column details.",
  });
