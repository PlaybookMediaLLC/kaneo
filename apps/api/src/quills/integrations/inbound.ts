import { and, eq, isNull, lt, ne, or, sql } from "drizzle-orm";
import { isTypeId } from "@kaneo/ids";
import { apiRouter, z } from "../../openapi";
import { postExternalLinks } from "../../database/quills/schema/external-links";
import { integrations } from "../../database/quills/schema/integrations";
import { posts } from "../../database/quills/schema/posts";
import { postStatuses } from "../../database/quills/schema/statuses";
import { defineQuillsRoute } from "../framework/define-route";
import { integrationWebhook, replayHorizon } from "../framework/signed";
import { ingestGitHub } from "../support/github-ingest";
import identify from "./identify";
import slackHook from "./slack-hook";

// POST /quills-public/signed/integrations/{type}/{integrationId}/webhook: GitHub and GitLab issue
// events for status sync. framework/signed.ts checks the signature with the integration's sealed
// webhook secret; the workspace is that integration's. A closed or reopened issue moves each post
// linked to it to the mapped status. Events older than the replay horizon, or older than the last
// state the link recorded, change nothing. While the GitHub inbox is on, issue and issue-comment
// events also reach its conversations (support/github-ingest.ts).

const githubUser = z
  .object({
    id: z.number().int().optional().openapi({
      description: "GitHub user ID.",
      example: 583231,
    }),
    login: z.string().max(100).optional().openapi({
      description: "GitHub login.",
      example: "octocat",
    }),
    avatar_url: z.string().max(2048).optional().openapi({
      description: "GitHub avatar URL.",
    }),
  })
  .openapi({ description: "A GitHub user, as GitHub sends it." });
const issueEvent = z
  .object({
    // GitHub `issues` and `issue_comment`
    action: z.string().max(50).optional().openapi({
      description:
        "GitHub event action. Status sync acts on `closed` and `reopened`; the GitHub inbox also reads `opened`, `created`, `edited` and `deleted`.",
      example: "closed",
    }),
    issue: z
      .object({
        number: z.number().int().positive().openapi({
          description: "Issue number in the repository.",
          example: 142,
        }),
        updated_at: z.string().max(64).optional().openapi({
          description:
            "When the issue last changed (ISO 8601). Orders events: an older one than the link's stored state changes nothing.",
          example: "2026-11-30T14:05:00Z",
        }),
        title: z.string().max(1000).optional().openapi({
          description: "Issue title.",
          example: "Export boards to CSV",
        }),
        body: z.string().max(100_000).nullable().optional().openapi({
          description: "Issue body (Markdown).",
        }),
        user: githubUser.nullish(),
        // Present on pull requests, which share these events.
        pull_request: z.object({}).optional().openapi({
          description:
            "Present when the issue is a pull request, which shares these events.",
        }),
      })
      .optional()
      .openapi({
        description: "GitHub issue of an `issues` or `issue_comment` event.",
      }),
    comment: z
      .object({
        id: z.number().int().positive().openapi({
          description: "GitHub comment ID.",
          example: 1234567890,
        }),
        body: z.string().max(100_000).optional().openapi({
          description: "Comment body (Markdown).",
        }),
        updated_at: z.string().max(64).optional().openapi({
          description: "When the comment last changed (ISO 8601).",
          example: "2026-11-30T14:05:00Z",
        }),
        user: githubUser.nullish(),
      })
      .optional()
      .openapi({ description: "GitHub comment of an `issue_comment` event." }),
    sender: githubUser.nullish(),
    // GitLab also sends `repository`, without full_name.
    repository: z
      .object({
        full_name: z.string().max(300).optional().openapi({
          description: "GitHub repository as `owner/repo`.",
          example: "acme/roadmap",
        }),
      })
      .optional()
      .openapi({
        description:
          "Repository of the event. GitLab sends it without `full_name`.",
      }),
    // GitLab `Issue Hook`
    object_kind: z.string().max(50).optional().openapi({
      description: "GitLab event kind. Status sync acts on `issue`.",
      example: "issue",
    }),
    object_attributes: z
      .object({
        iid: z.number().int().positive().openapi({
          description: "Issue number in the GitLab project.",
          example: 42,
        }),
        action: z.string().max(50).optional().openapi({
          description:
            "GitLab issue action. Status sync acts on `close` and `reopen`.",
          example: "close",
        }),
        updated_at: z.string().max(64).optional().openapi({
          description:
            "When the issue last changed. Orders events: an older one than the link's stored state changes nothing.",
          example: "2026-11-30 14:05:00 UTC",
        }),
      })
      .optional()
      .openapi({ description: "GitLab issue of an `Issue Hook` event." }),
    project: z
      .object({
        id: z.number().int().positive().openapi({
          description: "GitLab project ID.",
          example: 12345678,
        }),
      })
      .optional()
      .openapi({ description: "GitLab project of the event." }),
  })
  .openapi({
    description:
      "The provider's event payload as it sends it: a GitHub `issues` or `issue_comment` event, or a GitLab `Issue Hook`. Other fields are ignored.",
  });
type IssueEvent = z.output<typeof issueEvent>;

/** The issue and its new state, or null for an event that is not a close or a reopen. */
function statusChange(type: string, event: IssueEvent) {
  if (type === "github" && event.issue && event.repository?.full_name) {
    if (event.action !== "closed" && event.action !== "reopened") return null;
    return {
      externalId: `${event.repository.full_name}#${event.issue.number}`,
      status: event.action === "closed" ? "Closed" : "Open",
      at: event.issue.updated_at,
    };
  }
  const issue = event.object_attributes;
  if (
    type === "gitlab" &&
    event.object_kind === "issue" &&
    issue &&
    event.project
  ) {
    if (issue.action !== "close" && issue.action !== "reopen") return null;
    return {
      externalId: `${event.project.id}#${issue.iid}`,
      status: issue.action === "close" ? "closed" : "opened",
      at: issue.updated_at,
    };
  }
  return null;
}

const receive = defineQuillsRoute({
  audience: "signed",
  verifier: integrationWebhook,
  method: "post",
  path: "/integrations/{type}/{integrationId}/webhook",
  operationId: "receiveQuillsIntegrationWebhook",
  summary: "Receive a GitHub or GitLab issue event for status sync",
  description:
    "Called by GitHub or GitLab through the webhook that `enableQuillsStatusSync` registered, not by API clients. The path names the integration, and the webhook secret stored for it checks the request: GitHub signs the body (X-Hub-Signature-256: HMAC-SHA256); GitLab sends the secret (X-Gitlab-Token). A closed or reopened issue moves each post linked to it (at most 50 links) to the mapped status and records a `post.status_changed` event for each post that changed. Events older than 30 days, or older than the state that a link already holds, change nothing. While the GitHub inbox is on, GitHub issue and comment events also update its conversation and record message or conversation status events. A repeated delivery (the same body within 30 days) changes nothing and answers `duplicate: true`.",
  action: "update",
  params: z.object({
    type: z.enum(["github", "gitlab"]).openapi({
      description: "Provider that sends the event.",
      example: "github",
    }),
    integrationId: z
      .string()
      .regex(/^integration_[0-9a-z]{26}$/)
      .openapi({
        description:
          "ID of the GitHub or GitLab integration with status sync on.",
        example: "integration_01m8rxs5z7e8mtfnhk1f9zhgnz",
      }),
  }),
  body: issueEvent,
  response: z.object({
    applied: z.number().openapi({
      description: "Number of linked posts whose status changed.",
      example: 1,
    }),
    duplicate: z.boolean().openapi({
      description:
        "True when this delivery was already processed; nothing changed.",
    }),
    changed: z
      .array(
        z.object({
          postId: z.string().openapi({
            description: "Post that changed status.",
            example: "post_01m8rxs5z8e8mtfnj9zmkr0n4g",
          }),
          statusId: z.string().openapi({
            description: "The post's new status.",
            example: "post_status_01m8rxs5z8e8mtfnjpm7daknbw",
          }),
        }),
      )
      .openapi({ description: "Posts whose status changed." }),
    inbox: z
      .object({
        kind: z
          .enum(["message", "edited", "deleted", "closed", "reopened"])
          .openapi({
            description:
              "What changed in the GitHub inbox. `message`: a new issue or comment became a message. `edited` or `deleted`: a customer's message followed an edit or deletion. `closed` or `reopened`: the conversation status followed the issue.",
            example: "message",
          }),
        conversationId: z.string().openapi({
          description: "Conversation of the issue.",
          example: "conversation_01m8rxs5z8e8mtfnknh7swkn0q",
        }),
        messageIds: z.array(z.string()).openapi({
          description: "Messages that were created, edited or deleted.",
          example: ["conversation_msg_01m8rxs5z8e8mtfnkv0q4synnd"],
        }),
      })
      .nullable()
      .openapi({
        description:
          "Change in the GitHub inbox. Null when the inbox is off, for GitLab, or when nothing changed there.",
      }),
  }),
  responseDescription:
    "How many linked posts changed status, and what changed in the GitHub inbox",
  replay: { applied: 0, duplicate: true, changed: [], inbox: null },
  event: (_input, result) => {
    const changes = result.changed.map((change) => ({
      type: "post.status_changed" as const,
      entityType: "post" as const,
      entityId: change.postId,
      payload: { statusId: change.statusId, source: "integration" },
    }));
    const inbox = result.inbox;
    const messageEvent = {
      message: "message.created",
      edited: "message.updated",
      deleted: "message.deleted",
    } as const;
    const inboxChanges = !inbox
      ? []
      : inbox.kind === "closed" || inbox.kind === "reopened"
        ? [
            {
              type: "conversation.status_changed" as const,
              entityType: "conversation" as const,
              entityId: inbox.conversationId,
              payload: {
                status: inbox.kind === "closed" ? "closed" : "open",
                source: "github",
              },
            },
          ]
        : inbox.messageIds.map((messageId) => ({
            type: messageEvent[inbox.kind as keyof typeof messageEvent],
            entityType: "conversation_message" as const,
            entityId: messageId,
            payload: { conversationId: inbox.conversationId },
          }));
    const all = [...changes, ...inboxChanges];
    return all.length > 0 && all;
  },
  handler: async ({ db, params, body, credential }) => {
    const inbox =
      params.type === "github"
        ? await ingestGitHub(db, credential, body)
        : null;
    const none = { applied: 0, duplicate: false, changed: [], inbox };
    // Health telemetry at most once a minute: a burst of ignored events does not queue on the row lock.
    await db
      .update(integrations)
      .set({ lastInboundAt: new Date() })
      .where(
        and(
          eq(integrations.id, credential.integrationId),
          or(
            isNull(integrations.lastInboundAt),
            lt(integrations.lastInboundAt, sql`now() - interval '1 minute'`),
          ),
        ),
      );
    const change = statusChange(params.type, body);
    if (!change) return none;
    const parsed = change.at ? new Date(change.at) : new Date();
    const at = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
    // Older than the receipts: possibly a replay that the receipt store forgot.
    if (at < replayHorizon()) return none;
    const mapped = (
      credential.config.statusMappings as Record<string, unknown> | undefined
    )?.[change.status];
    const [status] =
      typeof mapped === "string" && isTypeId(mapped, "post_status")
        ? await db
            .select({ id: postStatuses.id })
            .from(postStatuses)
            .where(
              and(eq(postStatuses.id, mapped), isNull(postStatuses.deletedAt)),
            )
        : [];
    const links = await db
      .select({
        id: postExternalLinks.id,
        postId: postExternalLinks.postId,
        remoteStateAt: postExternalLinks.remoteStateAt,
      })
      .from(postExternalLinks)
      .where(
        and(
          eq(postExternalLinks.integrationId, credential.integrationId),
          eq(postExternalLinks.externalId, change.externalId),
          eq(postExternalLinks.status, "active"),
        ),
      )
      .limit(50)
      .for("update");
    const changed: { postId: string; statusId: string }[] = [];
    for (const link of links) {
      // Out of order: the link already holds a newer remote state.
      if (link.remoteStateAt && link.remoteStateAt >= at) continue;
      await db
        .update(postExternalLinks)
        .set({ remoteState: change.status, remoteStateAt: at })
        .where(eq(postExternalLinks.id, link.id));
      if (!status) continue;
      const [post] = await db
        .update(posts)
        .set({ statusId: status.id, updatedAt: new Date() })
        .where(
          and(
            eq(posts.id, link.postId),
            isNull(posts.deletedAt),
            or(isNull(posts.statusId), ne(posts.statusId, status.id)),
          ),
        )
        .returning({ id: posts.id });
      if (post) changed.push({ postId: post.id, statusId: status.id });
    }
    return { applied: changed.length, duplicate: false, changed, inbox };
  },
});

export default apiRouter()
  .openapi(...receive)
  .route("/", slackHook)
  .route("/", identify);
