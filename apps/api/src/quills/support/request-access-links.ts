import { and, desc, eq, isNull } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  nullableResponseTimestamp,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { requestAccessLinks } from "../../database/quills/schema/conversation";
import { defineQuillsRoute } from "../framework/define-route";
import { mintRequestLinkToken } from "../framework/request-magic-link";
import { portalPaths } from "../portal/paths";
import {
  conversationParams,
  findConversation,
  notFound,
} from "./conversation-model";
import { assertTeamVisible, resolveAllowedTeamIds } from "./team-scope";

const accessLinkItem = z
  .object({
    id: z.string().openapi({
      description: "Access link ID.",
      example: "request_link_01m8rzbm5kfqfrqfh7tx03yf1n",
    }),
    resourceType: z.enum(["conversation", "ticket"]).openapi({
      description:
        "Kind of record the link opens: `conversation` or `ticket`. These routes create and list `conversation` links only.",
      example: "conversation",
    }),
    resourceId: z.string().openapi({
      description: "ID of the conversation (or ticket) that the link opens.",
      example: "conversation_01m8rzbm5kfqfrqfhr5vnf92pk",
    }),
    expiresAt: responseTimestamp.openapi({
      description: "Time the link stops working, in ISO 8601 UTC.",
      example: "2027-01-15T09:26:53.000Z",
    }),
    revokedAt: nullableResponseTimestamp.openapi({
      description:
        "Time the link was revoked, in ISO 8601 UTC. Null while it's not revoked.",
      example: null,
    }),
    lastOpenedAt: nullableResponseTimestamp.openapi({
      description:
        "Time the requester last replied through the link, in ISO 8601 UTC. Null when they haven't. Reading the request through the link doesn't set it.",
      example: "2026-12-18T16:02:11.000Z",
    }),
    createdAt: responseTimestamp.openapi({
      description: "Time the link was created, in ISO 8601 UTC.",
      example: "2026-12-16T09:26:53.000Z",
    }),
  })
  .openapi({
    description:
      "A signed magic link that lets a requester open one support request in the portal without signing in. The token itself is never listed.",
  });

const linkParams = z.object({
  linkId: flexibleToTypeIdSchema("request_link").openapi({
    description: "Access link ID. Accepts the TypeID or its UUID.",
    example: "request_link_01m8rzbm5kfqfrqfh7tx03yf1n",
  }),
});
const teamScope =
  "Callers without the `update` permission who belong to one or more teams only see conversations assigned to those teams; any other conversation is not found.";

const listAccessLinks = defineQuillsRoute({
  method: "get",
  path: "/conversations/{conversationId}/access-links",
  operationId: "listQuillsConversationAccessLinks",
  summary: "List signed magic links issued for a conversation",
  description: `Lists the conversation's magic links, newest first, at most 50, including expired and revoked ones. Tokens are never returned after creation. ${teamScope} Requires the \`read\` permission.`,
  action: "read",
  callerActions: true,
  params: conversationParams,
  response: z.object({
    items: z.array(accessLinkItem).openapi({
      description:
        "The conversation's magic links, newest first, at most 50. Expired and revoked links are included.",
    }),
  }),
  responseDescription: "Magic links for this conversation",
  errors: {
    404: "Conversation not found, or not assigned to one of the caller's teams",
    409: "Not returned by this route",
  },
  handler: async ({ db, workspaceId, actor, actions, params }) => {
    const allowedTeams = await resolveAllowedTeamIds(
      db,
      workspaceId,
      actor,
      actions,
    );
    const conversation = await findConversation(db, params.conversationId);
    assertTeamVisible(
      allowedTeams,
      conversation.assignedTeamId,
      "Conversation",
    );
    const items = await db
      .select({
        id: requestAccessLinks.id,
        resourceType: requestAccessLinks.resourceType,
        resourceId: requestAccessLinks.resourceId,
        expiresAt: requestAccessLinks.expiresAt,
        revokedAt: requestAccessLinks.revokedAt,
        lastOpenedAt: requestAccessLinks.lastOpenedAt,
        createdAt: requestAccessLinks.createdAt,
      })
      .from(requestAccessLinks)
      .where(
        and(
          eq(requestAccessLinks.resourceType, "conversation"),
          eq(requestAccessLinks.resourceId, conversation.id),
        ),
      )
      .orderBy(desc(requestAccessLinks.createdAt))
      .limit(50);
    return { items };
  },
});

const createAccessLink = defineQuillsRoute({
  method: "post",
  path: "/conversations/{conversationId}/access-links",
  operationId: "createQuillsConversationAccessLink",
  summary: "Mint a signed magic link for a conversation's requester",
  description:
    "Creates a signed magic link with which the conversation's requester can read this one conversation in the portal and reply to it without signing in. The link works for `ttlDays` days and can be revoked at any time. The token and URL are returned only in this response: only a hash of the token is stored. Nothing sends the link for you; share the URL with the requester yourself. Requires the `update` permission. Records no event; revoking a link records `request_link.revoked`.",
  action: "update",
  params: conversationParams,
  body: z
    .object({
      ttlDays: z.number().int().min(1).max(90).default(30).openapi({
        description:
          "Number of days the link stays valid, from 1 to 90. Defaults to 30.",
        example: 30,
      }),
    })
    .default({ ttlDays: 30 }),
  response: z.object({
    link: accessLinkItem.openapi({ description: "The new access link." }),
    token: z.string().openapi({
      description:
        "Signed magic-link token. Returned only here; only its hash is stored. Treat it as opaque and secret.",
      example: "rl1.ZXhhbXBsZS1wYXlsb2Fk.ZXhhbXBsZS1zaWduYXR1cmU",
    }),
    url: z.string().openapi({
      description:
        "Portal URL that opens the request with the token, built from the instance's web app URL.",
      example:
        "https://app.example.com/portal/cfklow33tpuxgpxko9nxqllg/r/rl1.ZXhhbXBsZS1wYXlsb2Fk.ZXhhbXBsZS1zaWduYXR1cmU",
    }),
  }),
  responseDescription: "The newly minted magic link (token is returned once)",
  allowKeys: ["token"],
  errors: {
    404: "Conversation not found",
    409: "Not returned by this route",
  },
  event: {
    none: "Ephemeral magic-link token creation; revocations emit request_link.revoked",
  },
  handler: async ({ db, workspaceId, params, body }) => {
    const conversation = await findConversation(db, params.conversationId);
    if (conversation.visibility === "private") {
      throw new HTTPException(409, {
        message: "Magic links cannot be created for private conversations",
      });
    }
    const minted = mintRequestLinkToken({
      workspaceId,
      resourceType: "conversation",
      resourceId: conversation.id,
      principalId: conversation.visitorPrincipalId,
      ttlDays: body.ttlDays,
    });
    const [row] = await db
      .insert(requestAccessLinks)
      .values({
        tokenHash: minted.tokenHash,
        resourceType: "conversation",
        resourceId: conversation.id,
        principalId: conversation.visitorPrincipalId,
        expiresAt: minted.expiresAt,
      })
      .returning({
        id: requestAccessLinks.id,
        resourceType: requestAccessLinks.resourceType,
        resourceId: requestAccessLinks.resourceId,
        expiresAt: requestAccessLinks.expiresAt,
        revokedAt: requestAccessLinks.revokedAt,
        lastOpenedAt: requestAccessLinks.lastOpenedAt,
        createdAt: requestAccessLinks.createdAt,
      });
    return {
      link: row!,
      token: minted.token,
      url: portalPaths.requestLink(workspaceId, minted.token),
    };
  },
});

const revokeAccessLink = defineQuillsRoute({
  method: "post",
  path: "/access-links/{linkId}/revoke",
  operationId: "revokeQuillsAccessLink",
  summary: "Revoke a single magic link immediately",
  description:
    "Revokes one magic link so it stops working at once. Idempotent: revoking a link that's already revoked succeeds with `changed: false`. Requires the `update` permission. Records a `request_link.revoked` event on the conversation when the link changed.",
  action: "update",
  params: linkParams,
  response: z.object({
    id: z.string().openapi({
      description: "ID of the access link.",
      example: "request_link_01m8rzbm5kfqfrqfh7tx03yf1n",
    }),
    conversationId: z.string().openapi({
      description: "ID of the conversation that the link opens.",
      example: "conversation_01m8rzbm5kfqfrqfhr5vnf92pk",
    }),
    revoked: z.literal(true).openapi({
      description: "Always `true`: the link is revoked.",
      example: true,
    }),
    changed: z.boolean().openapi({
      description:
        "Whether this request revoked the link. False when it was already revoked.",
      example: true,
    }),
  }),
  responseDescription: "Revocation result",
  errors: {
    404: "Access link not found",
    409: "Not returned by this route",
  },
  event: (_input, result) =>
    result.changed && {
      type: "request_link.revoked",
      entityType: "conversation",
      entityId: result.conversationId,
      payload: { linkId: result.id },
    },
  handler: async ({ db, params }) => {
    const [existing] = await db
      .select({
        id: requestAccessLinks.id,
        resourceId: requestAccessLinks.resourceId,
        revokedAt: requestAccessLinks.revokedAt,
      })
      .from(requestAccessLinks)
      .where(eq(requestAccessLinks.id, params.linkId))
      .limit(1);
    if (!existing) throw notFound("Access link");
    if (existing.revokedAt) {
      return {
        id: existing.id,
        conversationId: existing.resourceId,
        revoked: true as const,
        changed: false,
      };
    }
    await db
      .update(requestAccessLinks)
      .set({ revokedAt: new Date() })
      .where(eq(requestAccessLinks.id, existing.id));
    return {
      id: existing.id,
      conversationId: existing.resourceId,
      revoked: true as const,
      changed: true,
    };
  },
});

const revokeAllConversationAccessLinks = defineQuillsRoute({
  method: "post",
  path: "/conversations/{conversationId}/access-links/revoke-all",
  operationId: "revokeAllQuillsConversationAccessLinks",
  summary: "Revoke every active magic link for a conversation immediately",
  description:
    "Revokes every magic link of the conversation that isn't revoked yet, so they stop working at once. Links that were already revoked keep their revocation time. Idempotent. Requires the `update` permission. Records a `request_link.revoked` event with the count when at least one link was revoked.",
  action: "update",
  params: conversationParams,
  response: z.object({
    conversationId: z.string().openapi({
      description: "ID of the conversation.",
      example: "conversation_01m8rzbm5kfqfrqfhr5vnf92pk",
    }),
    revokedCount: z.number().int().min(0).openapi({
      description:
        "Number of links this request revoked, including expired links that hadn't been revoked. Zero when there were none.",
      example: 2,
    }),
  }),
  responseDescription: "Number of links revoked",
  errors: {
    404: "Conversation not found",
    409: "Not returned by this route",
  },
  event: ({ params }, result) =>
    result.revokedCount > 0 && {
      type: "request_link.revoked",
      entityType: "conversation",
      entityId: params.conversationId,
      payload: { revokedCount: String(result.revokedCount) },
    },
  handler: async ({ db, params }) => {
    const conversation = await findConversation(db, params.conversationId);
    const updated = await db
      .update(requestAccessLinks)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(requestAccessLinks.resourceType, "conversation"),
          eq(requestAccessLinks.resourceId, conversation.id),
          isNull(requestAccessLinks.revokedAt),
        ),
      )
      .returning({ id: requestAccessLinks.id });
    return {
      conversationId: conversation.id,
      revokedCount: updated.length,
    };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listAccessLinks)
  .openapi(...createAccessLink)
  .openapi(...revokeAccessLink)
  .openapi(...revokeAllConversationAccessLinks);
