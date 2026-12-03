import { desc, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { postExternalLinks as links } from "../../database/quills/schema/external-links";
import { posts } from "../../database/quills/schema/posts";
import { defineQuillsRoute } from "../framework/define-route";
import { findPost, loadProjects } from "../feedback/visibility";
import { httpsUrl } from "./catalog";

const params = z.object({
  postId: flexibleToTypeIdSchema("post").openapi({
    description: "Post ID (a TypeID; the bare UUID is also accepted).",
    example: "post_01m8rxs5z8e8mtfnj9zmkr0n4g",
  }),
});
const errors = {
  403: "The caller lacks the required permission, or the API key lacks its scope",
  404: "No post with this ID, or the post is on a board that the caller cannot see",
};

const listLinks = defineQuillsRoute({
  method: "get",
  path: "/posts/{postId}/external-links",
  operationId: "listQuillsPostExternalLinks",
  summary: "List the external items linked to a post",
  description:
    "Lists the issues, tickets and other provider items linked to a post, newest first, at most 100. Reads stored links only; the provider is not called. Requires the `read` permission and access to the post's board.",
  action: "read",
  params,
  load: loadProjects,
  response: z.object({
    links: z
      .array(
        z.object({
          id: z.string().openapi({
            description: "External link ID.",
            example: "post_external_link_01m8rxs5z8e8mtfnkc1v5vyh33",
          }),
          integrationType: z.string().openapi({
            description:
              "Provider key of the linked item, such as `github` or `zendesk`.",
            example: "github",
          }),
          externalId: z.string().openapi({
            description:
              "The item's ID in the provider, such as `owner/repo#142` for a GitHub issue.",
            example: "acme/roadmap#142",
          }),
          externalDisplayId: z.string().nullable().openapi({
            description:
              "Short label of the item, such as `#142` or `QUA-24`. Null: show `externalId`.",
            example: "#142",
          }),
          externalUrl: z.string().nullable().openapi({
            description:
              "HTTPS link to the item in the provider. Null when none was stored or it is not an HTTPS URL without credentials.",
            example: "https://github.com/acme/roadmap/issues/142",
          }),
          status: z.string().openapi({
            description: "Link state. `active` for a live link.",
            example: "active",
          }),
          remoteTitle: z.string().nullable().openapi({
            description:
              "Cached title of the item in the provider, for display. Null when unknown.",
            example: "Export boards to CSV",
          }),
          remoteState: z.string().nullable().openapi({
            description:
              "Cached state of the item in the provider, as its webhooks last reported it (for example `Closed` for GitHub or `closed` for GitLab). Null when no state was reported.",
            example: "Open",
          }),
          origin: z.string().nullable().openapi({
            description:
              "How the link was made. `event`: a delivery created the item. `push`: a teammate's issue request created it. `reference`: a teammate linked an existing item. `sidebar`: an app in the provider linked it. Null for older links.",
            example: "event",
          }),
          createdAt: z.string().openapi({
            description: "When the link was made (ISO 8601, UTC).",
            example: "2026-11-30T14:05:00.000Z",
          }),
        }),
      )
      .openapi({
        description: "The post's external links, newest first, at most 100",
      }),
  }),
  responseDescription: "Linked external items, newest first (at most 100)",
  errors,
  handler: async ({ db, params, loaded: projects }) => {
    await findPost(db, params.postId, projects);
    const rows = await db
      .select({
        id: links.id,
        integrationType: links.integrationType,
        externalId: links.externalId,
        externalDisplayId: links.externalDisplayId,
        externalUrl: links.externalUrl,
        status: links.status,
        remoteTitle: links.remoteTitle,
        remoteState: links.remoteState,
        origin: links.origin,
        createdAt: links.createdAt,
      })
      .from(links)
      .where(eq(links.postId, params.postId))
      .orderBy(desc(links.createdAt))
      .limit(100);
    return {
      links: rows.map((row) => ({
        ...row,
        externalUrl: httpsUrl(row.externalUrl),
        createdAt: row.createdAt.toISOString(),
      })),
    };
  },
});

const resyncPost = defineQuillsRoute({
  method: "post",
  path: "/posts/{postId}/integration-sync",
  operationId: "retryQuillsPostIntegrationSync",
  summary: "Queue a post's integration deliveries again",
  description:
    "Queues the post's create delivery for each mapped destination that has none, after this request commits. A destination that already has one keeps it; use sync recovery for it. Does not replay webhooks, mail or notifications. Records a `post.integration_sync_requested` event, which the worker turns into the deliveries. Requires the `manage_settings` permission and access to the post's board.",
  action: "manage_settings",
  params,
  load: loadProjects,
  response: z.object({
    requested: z.boolean().openapi({
      description:
        "Always true: the request was recorded. The deliveries show up in the integration's sync history.",
    }),
  }),
  responseDescription: "Resync requested",
  errors: {
    ...errors,
    409: "The post is not published (for example it awaits moderation)",
  },
  event: ({ params }) => ({
    type: "post.integration_sync_requested",
    entityType: "post",
    entityId: params.postId,
  }),
  handler: async ({ db, params, loaded: projects }) => {
    await findPost(db, params.postId, projects);
    const [post] = await db
      .select({ moderationState: posts.moderationState })
      .from(posts)
      .where(eq(posts.id, params.postId));
    if (post?.moderationState !== "published")
      throw new HTTPException(409, {
        message: "Only published posts can be synced",
      });
    return { requested: true };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listLinks)
  .openapi(...resyncPost);
