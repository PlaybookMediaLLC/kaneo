import { z } from "../openapi";

export const projectIdParam = z.object({
  projectId: z.string().openapi({
    description: "ID of the project.",
    example: "cef5d6uaajgxwpe38vkp4khl",
  }),
});

export const workflowRuleParam = z.object({
  id: z.string().openapi({
    description: "ID of the workflow rule.",
    example: "vqjwk6a90kv81dixs3ndtyqd",
  }),
});

const workflowEventTypes = [
  "branch_push",
  "pr_opened",
  "pr_merged",
  "issue_opened",
  "issue_closed",
  "issue_reopened",
] as const;

export const upsertWorkflowRuleBody = z
  .object({
    integrationType: z.string().openapi({
      description:
        "Integration whose events the rule handles, stored as given. Integrations look up rules for `github`, `gitlab`, `gitea` and `tangled`.",
      example: "github",
    }),
    eventType: z.enum(workflowEventTypes).openapi({
      description:
        "Integration event that triggers the rule. `branch_push`: a branch linked to the task was pushed. `pr_opened`: a linked pull or merge request was opened. `pr_merged`: a linked pull or merge request was merged. `issue_opened`, `issue_closed`, `issue_reopened`: the linked issue was opened, closed or reopened. Tangled supports only `branch_push`; pull request and issue events are not available for it.",
      example: "pr_merged",
    }),
    columnId: z.string().openapi({
      description:
        "ID of the column, in the same project, that tasks are moved to when the event fires.",
      example: "m4e9zz9dn4huwwyxp542ewhm",
    }),
  })
  .refine(
    (body) =>
      body.integrationType !== "tangled" || body.eventType === "branch_push",
    {
      message: "Tangled supports only branch push workflow rules",
      path: ["eventType"],
    },
  );
