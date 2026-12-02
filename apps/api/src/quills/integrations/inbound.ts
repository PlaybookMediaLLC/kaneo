import { and, eq, isNull, lt, or, sql } from "drizzle-orm";
import { apiRouter, z } from "../../openapi";
import { integrations } from "../../database/quills/schema/integrations";
import { defineQuillsRoute } from "../framework/define-route";
import { integrationWebhook, replayHorizon } from "../framework/signed";
import { ingestGitHub } from "../support/github-ingest";
import identify from "./identify";
import { applyInboundExternalStatus } from "./inbound-status";
import slackHook from "./slack-hook";

// POST /quills-public/signed/integrations/{type}/{integrationId}/webhook: GitHub and GitLab issue
// events for status sync. framework/signed.ts checks the signature with the integration's sealed
// webhook secret; the workspace is that integration's. A closed or reopened issue moves each post
// and ticket linked to it to the mapped status while suppressing echo loops (#297).

const githubUser = z.object({
  id: z.number().int().optional(),
  login: z.string().max(100).optional(),
  avatar_url: z.string().max(2048).optional(),
});
const issueEvent = z.object({
  // GitHub `issues` and `issue_comment`
  action: z.string().max(50).optional(),
  issue: z
    .object({
      number: z.number().int().positive(),
      updated_at: z.string().max(64).optional(),
      title: z.string().max(1000).optional(),
      body: z.string().max(100_000).nullable().optional(),
      user: githubUser.nullish(),
      // Present on pull requests, which share these events.
      pull_request: z.object({}).optional(),
    })
    .optional(),
  comment: z
    .object({
      id: z.number().int().positive(),
      body: z.string().max(100_000).optional(),
      updated_at: z.string().max(64).optional(),
      user: githubUser.nullish(),
    })
    .optional(),
  sender: githubUser.nullish(),
  // GitLab also sends `repository`, without full_name.
  repository: z
    .object({ full_name: z.string().max(300).optional() })
    .optional(),
  // GitLab `Issue Hook`
  object_kind: z.string().max(50).optional(),
  object_attributes: z
    .object({
      iid: z.number().int().positive(),
      action: z.string().max(50).optional(),
      updated_at: z.string().max(64).optional(),
    })
    .optional(),
  project: z.object({ id: z.number().int().positive() }).optional(),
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
    "GitHub signs the body (X-Hub-Signature-256); GitLab sends the secret (X-Gitlab-Token). A repeated delivery changes nothing.",
  action: "update",
  params: z.object({
    type: z.enum(["github", "gitlab"]),
    integrationId: z.string().regex(/^integration_[0-9a-z]{26}$/),
  }),
  body: issueEvent,
  response: z.object({
    applied: z.number(),
    duplicate: z.boolean(),
    changed: z.array(z.object({ postId: z.string(), statusId: z.string() })),
    changedTickets: z
      .array(z.object({ ticketId: z.string(), statusId: z.string() }))
      .optional(),
    inbox: z
      .object({
        kind: z.enum(["message", "edited", "deleted", "closed", "reopened"]),
        conversationId: z.string(),
        messageIds: z.array(z.string()),
      })
      .nullable(),
  }),
  responseDescription:
    "How many linked posts and tickets changed status, and what changed in the GitHub inbox",
  replay: {
    applied: 0,
    duplicate: true,
    changed: [],
    changedTickets: [],
    inbox: null,
  },
  event: (_input, result) => {
    const postChanges = result.changed.map((change) => ({
      type: "post.status_changed" as const,
      entityType: "post" as const,
      entityId: change.postId,
      payload: { statusId: change.statusId, source: "integration" },
    }));
    const ticketChanges = (result.changedTickets ?? []).map((change) => ({
      type: "ticket.status_changed" as const,
      entityType: "ticket" as const,
      entityId: change.ticketId,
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
    const all = [...postChanges, ...ticketChanges, ...inboxChanges];
    return all.length > 0 && all;
  },
  handler: async ({ db, params, body, credential }) => {
    const inbox =
      params.type === "github"
        ? await ingestGitHub(db, credential, body)
        : null;
    const none = {
      applied: 0,
      duplicate: false,
      changed: [],
      changedTickets: [],
      inbox,
    };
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
    if (at < replayHorizon()) return none;
    const { changed, changedTickets } = await applyInboundExternalStatus(db, {
      providerType: params.type,
      integrationId: credential.integrationId,
      externalId: change.externalId,
      status: change.status,
      at,
      config: credential.config,
    });
    return {
      applied: changed.length + changedTickets.length,
      duplicate: false,
      changed,
      changedTickets,
      inbox,
    };
  },
});

export default apiRouter()
  .openapi(...receive)
  .route("/", slackHook)
  .route("/", identify);
