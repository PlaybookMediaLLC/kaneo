import { z } from "../openapi";

export const taskIdParam = z.object({
  taskId: z.string().openapi({
    description: "ID of the task.",
    example: "bkh59p9dpz3efjy7e59v55jd",
  }),
});

export const pullRequestMetadata = z
  .object({
    state: z.enum(["open", "closed"]).openapi({
      description:
        "Pull request state: `open` while it can still be merged, `closed` once merged or closed without merging.",
      example: "open",
    }),
    merged: z.boolean().default(false).openapi({
      description: "Whether the pull request was merged. Defaults to false.",
      example: false,
    }),
    draft: z.boolean().default(false).openapi({
      description: "Whether the pull request is a draft. Defaults to false.",
      example: false,
    }),
  })
  .openapi("PullRequestLinkMetadata", {
    description:
      "Pull request status shown on the task: open, draft, merged or closed.",
  });

// The URL is rendered as a link href, so schemes that run script or reach
// local content are rejected. Any other scheme is allowed so links can open
// desktop apps (obsidian://, vscode://, ...).
const blockedSchemes = ["javascript:", "data:", "vbscript:", "file:", "blob:"];

function hasAllowedScheme(value: string) {
  try {
    return !blockedSchemes.includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

export const createExternalLinkBody = z
  .object({
    url: z
      .string()
      .url()
      .refine(hasAllowedScheme, "URL scheme is not allowed")
      .describe(
        "A URL, such as an HTTPS link or an app link like obsidian://. Pull request links must use HTTP or HTTPS. javascript:, data:, vbscript:, file: and blob: URLs are rejected.",
      )
      .openapi({ example: "https://github.com/acme/website/pull/128" }),
    title: z.string().max(200).optional().openapi({
      description:
        "Display title for the link, up to 200 characters. When omitted, the link has no title.",
      example: "Fix login redirect",
    }),
    resourceType: z
      .enum(["url", "pull_request"])
      .default("url")
      .describe(
        "Kind of link: `url` for a resource link (the default), or `pull_request` to show the link as a pull request with its status. For a pull request, the number in a `/pull/`, `/pulls/`, `/merge_requests/` or `/pull-requests/` path becomes the link's externalId.",
      )
      .openapi({ example: "pull_request" }),
    metadata: pullRequestMetadata
      .optional()
      .describe("Pull request status. Only accepted for `pull_request` links."),
  })
  .refine(
    ({ url, resourceType }) =>
      resourceType !== "pull_request" || /^https?:\/\//i.test(url),
    { path: ["url"], message: "Pull request links must use HTTP or HTTPS" },
  );

export const updateExternalLinkBody = z
  .object({
    title: z.string().max(200).optional().openapi({
      description:
        "New display title, up to 200 characters. Omit to keep the current title.",
      example: "Fix login redirect",
    }),
    metadata: pullRequestMetadata
      .optional()
      .describe("Pull request status. Only accepted for `pull_request` links."),
  })
  .refine((body) => body.title !== undefined || body.metadata !== undefined, {
    message: "Provide a title or metadata to update",
  });

export const deleteExternalLinkParam = taskIdParam.extend({
  id: z.string().openapi({
    description: "ID of the external link.",
    example: "ghlz1fqn1h9zzgwvcyi4w4xd",
  }),
});
