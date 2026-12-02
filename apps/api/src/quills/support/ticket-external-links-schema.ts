// Body and response schemas of the ticket tracker issue link routes, with their OpenAPI metadata.
// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { z } from "../../openapi";

const integrationTypeDescription =
  "Issue tracker the link points into: `github` or `gitlab`.";
const integrationIdField = flexibleToTypeIdSchema("integration").openapi({
  description:
    "Active GitHub or GitLab connection of the workspace (TypeID or UUID).",
  example: "integration_01m8rza3saferr4fq7m4tsszcr",
});
const linkView = z.object({
  id: z.string().openapi({
    description: "Link ID (TypeID).",
    example: "ticket_external_link_01m8rza3sbferr4fq8ezt1wj7s",
  }),
  integrationType: z.string().openapi({
    description: integrationTypeDescription,
    example: "github",
  }),
  externalId: z.string().openapi({
    description:
      "Issue reference in the tracker: `owner/repo#number` on GitHub, `<project ID>#number` on GitLab.",
    example: "acme/website#128",
  }),
  externalDisplayId: z.string().nullable().openapi({
    description: "Reference shown to teammates. Null when the link has none.",
    example: "acme/website#128",
  }),
  externalUrl: z.string().nullable().openapi({
    description:
      "HTTPS URL of the issue. Null when unknown, for example for a GitLab reference linked by hand.",
    example: "https://github.com/acme/website/issues/128",
  }),
  createdAt: z.string().openapi({
    description: "Time the link was created, in ISO 8601 UTC.",
    example: "2026-03-14T11:05:00.000Z",
  }),
});
export const listLinksResponse = z.object({
  links: z
    .array(linkView)
    .openapi({ description: "Active issue links, oldest first." }),
  trackers: z
    .array(
      z.object({
        integrationId: z.string().openapi({
          description: "Connection ID (TypeID).",
          example: "integration_01m8rza3saferr4fq7m4tsszcr",
        }),
        integrationType: z.string().openapi({
          description: "Tracker type: `github` or `gitlab`.",
          example: "github",
        }),
        name: z.string().openapi({
          description: "Display name of the tracker.",
          example: "GitHub",
        }),
        channels: z.array(z.string()).openapi({
          description:
            "Channels configured on the connection, up to 200: `owner:repo` for GitHub, the numeric project ID for GitLab.",
          example: ["acme:website", "acme:api"],
        }),
      }),
    )
    .openapi({
      description:
        "Active issue-tracker connections an issue can be linked or created in.",
    }),
});
export const linkIssueBody = z.object({
  integrationId: integrationIdField,
  issue: z.string().trim().min(1).max(500).openapi({
    description:
      "Issue reference, up to 500 characters. GitHub: `owner/repo#12` or `https://github.com/owner/repo/issues/12`; GitLab: `<project ID>#12`.",
    example: "acme/website#128",
  }),
});
export const linkIssueResponse = linkView.extend({
  changed: z.boolean().openapi({
    description:
      "Whether a new link was created. False when the ticket was already linked to the issue.",
    example: true,
  }),
});
export const createIssueBody = z.object({
  integrationId: integrationIdField,
  target: z.string().min(1).max(100).openapi({
    description:
      "Channel to create the issue in, one of the connection's `channels`: `owner:repo` for GitHub, the numeric project ID for GitLab.",
    example: "acme:website",
  }),
});
export const createIssueResponse = z.object({
  operationId: z.string().openapi({
    description: "ID of the queued sync operation.",
    example: "6f0c2a8e-4b1d-4c55-9a7e-2d3f1b8c9e01",
  }),
  state: z.string().openapi({
    description:
      "Current state of the operation; `queued` until the worker picks it up.",
    example: "queued",
  }),
  changed: z.boolean().openapi({
    description:
      "Whether this call queued the operation. False when it already existed.",
    example: true,
  }),
});
