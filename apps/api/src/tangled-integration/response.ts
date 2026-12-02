import { z } from "../openapi";
import { tangledOutcomeCodes } from "../plugins/tangled/outcome-types";

export const tangledProjectConnectionSchema = z
  .object({
    integrationId: z.string().openapi({
      description:
        "ID of the integration. Also the last segment of `webhookUrl`.",
      example: "rmj63dhunda6v4ufepcb35cq",
    }),
    webhookUrl: z
      .string()
      .describe("Public URL for signed Tangled webhook deliveries"),
    baseUrl: z.string().openapi({
      description: "HTTPS origin of the Tangled read API.",
      example: "https://tangled.example.com",
    }),
    repositoryId: z.string().openapi({
      description:
        "Webhook repository identity: owner DID followed by / and the repository name. Deliveries must name this repository.",
      example: "did:plc:acmeexampleowner0000000/website",
    }),
    repositoryDid: z.string().openapi({
      description:
        "Stable DID of the repository, used to read it from the Tangled read API.",
      example: "did:plc:websiterepoexample000000",
    }),
    repositoryUrl: z.string().openapi({
      description:
        "HTTPS URL of the repository's web page, used to build branch links.",
      example: "https://tangled.example.com/acme.example.com/website",
    }),
    branchPattern: z.string().openapi({
      description:
        "Template that branch names must follow to be linked to a task, such as `{slug}-{number}`.",
      example: "{slug}-{number}",
    }),
    isActive: z.boolean().openapi({
      description: "Whether webhook deliveries are processed.",
      example: true,
    }),
    hasSecret: z.boolean().openapi({
      description:
        "Whether a webhook secret is stored. The secret itself is never returned.",
      example: true,
    }),
  })
  .openapi({
    description:
      "A project's connection to a Tangled repository. The webhook secret is never returned.",
  });

export const tangledOutcomeSchema = z
  .object({
    eventType: z.enum(["push", "pull_request", "reconciliation"]).openapi({
      description:
        "What was processed. `push`: a branch or tag push webhook. `pull_request`: a pull request webhook. `reconciliation`: the scheduled check of linked branches.",
      example: "push",
    }),
    outcome: z.enum(["applied", "skipped", "failed"]).openapi({
      description:
        "Result of processing. `applied`: a task changed. `skipped`: nothing needed to change or the event is not supported. `failed`: the change could not be made; see `code`.",
      example: "applied",
    }),
    code: z.enum(tangledOutcomeCodes).openapi({
      description:
        "Reason for the outcome. `branch_linked`: the branch was linked to its task. `branch_unchanged`: the link was already current. `branch_missing`: the branch no longer exists on Tangled. `branch_unmatched`: the branch name does not match the branch pattern. `branch_conflict`: the branch is already linked to another task. `task_not_found`: no task in the project has the number in the branch name. `tag_ignored`: tag pushes are ignored. `pull_request_unsupported`: pull request events are not applied. `upstream_failed`: the Tangled read API request failed. `repository_changed`: the repository DID now points to a different webhook repository identity.",
      example: "branch_linked",
    }),
    ref: z.string().nullable().openapi({
      description:
        "Full Git ref that was processed, such as `refs/heads/web-12`. Null for pull request events.",
      example: "refs/heads/web-12",
    }),
    checkedAt: z.string().datetime().openapi({
      description: "Time the outcome was recorded, in UTC.",
      example: "2026-11-18T10:42:00.000Z",
    }),
  })
  .openapi({
    description:
      "The latest processing outcome of a Tangled connection. No webhook payload is stored.",
  });

export const tangledDeleteResultSchema = z
  .object({
    success: z.literal(true).openapi({
      description: "Always `true` when the connection was removed.",
      example: true,
    }),
  })
  .openapi({
    description: "Confirmation that a Tangled connection was removed.",
  });
