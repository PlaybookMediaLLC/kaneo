import { responseTimestamp, z } from "../openapi";

export const externalLinkSchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the external link.",
      example: "ghlz1fqn1h9zzgwvcyi4w4xd",
    }),
    taskId: z.string().openapi({
      description: "ID of the task the link is on.",
      example: "bkh59p9dpz3efjy7e59v55jd",
    }),
    integrationId: z.string().nullable().openapi({
      description:
        "ID of the integration that manages the link. Null for a manually added link.",
      example: null,
    }),
    resourceType: z.string().openapi({
      description:
        "Kind of resource: `url` or `pull_request` for a manual link, or an integration resource such as `issue` or `pull_request`.",
      example: "pull_request",
    }),
    externalId: z.string().openapi({
      description:
        "Provider's identifier for the resource. For a manual link, the URL, or the pull request number when it can be read from the URL.",
      example: "128",
    }),
    url: z.string().openapi({
      description: "URL the link opens.",
      example: "https://github.com/acme/website/pull/128",
    }),
    title: z.string().nullable().openapi({
      description: "Display title of the link. Null when none was set.",
      example: "Fix login redirect",
    }),
    metadata: z
      .unknown()
      .nullable()
      .openapi({
        description:
          "Provider-specific payload, parsed from the stored JSON string. For a manual pull request link, `{ state, merged, draft }`. Null when the link has no metadata.",
        example: { state: "open", merged: false, draft: false },
      }),
    createdAt: responseTimestamp.openapi({
      description: "Time the link was added, in UTC.",
      example: "2026-11-18T10:42:00.000Z",
    }),
    updatedAt: responseTimestamp.openapi({
      description: "Time the link was last changed, in UTC.",
      example: "2026-11-18T10:42:00.000Z",
    }),
    // The route selects only id/type here on purpose: integration.config holds
    // plaintext provider secrets and any workspace member can read this route.
    integration: z
      .object({
        id: z.string().openapi({
          description: "ID of the integration.",
          example: "rmj63dhunda6v4ufepcb35cq",
        }),
        type: z.string().openapi({
          description: "Integration type, such as `github` or `gitea`.",
          example: "github",
        }),
      })
      .nullable()
      .openapi("ExternalLinkIntegration", {
        description:
          "Integration that manages the link. Null for a manually added link.",
      }),
  })
  .openapi("ExternalLink", {
    description:
      "A link from a task to an outside resource, added by hand or by a connected integration.",
  });

export const createdExternalLinkSchema = externalLinkSchema
  .omit({
    integration: true,
  })
  .openapi("CreatedExternalLink", {
    description: "An external link as stored, without its integration summary.",
  });

export const externalLinkListSchema = z.array(externalLinkSchema);

export const deletedExternalLinkSchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the removed link.",
      example: "ghlz1fqn1h9zzgwvcyi4w4xd",
    }),
  })
  .openapi("DeletedExternalLink", { description: "The removed link." });
