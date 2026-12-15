import { and, eq, isNull, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { apiRouter, z } from "../../openapi";
import {
  principal,
  settings,
  user as customer,
} from "../../database/quills/schema/auth";
import { conversations } from "../../database/quills/schema/conversation";
import { presenceStream } from "../../database/quills/schema/kv";
import {
  pageViews,
  visitorDevices,
} from "../../database/quills/schema/visitor-analytics";
import { isSpamBlocked } from "../framework/anti-spam";
import {
  markWidgetFirstSeen,
  mintWidgetSession,
  revokeWidgetSession,
  widgetEnabled,
} from "../framework/audience";
import { defineQuillsRoute } from "../framework/define-route";
import { signInLinkAvailable } from "../framework/sign-in-link";
import { verifyWidgetResumeToken } from "../framework/signed";
import { httpUrl } from "../portal/feedback/viewer";
import { portalOn } from "../settings/area";
import { agentsOnline } from "../support/presence";

// The widget session itself, visitor presence heartbeats, resume-from-email, and device linking.

const getSession = defineQuillsRoute({
  audience: "widget",
  method: "get",
  path: "/widget/session",
  operationId: "getQuillsWidgetSession",
  summary: "Validate the widget session",
  description:
    "Checks the widget session and returns its visitor. Send the widget session token from identifyQuillsWidgetVisitor or createQuillsWidgetAnonymousSession as `Authorization: Bearer <token>`. A missing, expired or revoked session answers 401. user is null for an anonymous visitor. The session expires 7 days after identify, and rotating the widget secret ends it. canPortalHandoff is true for an identified visitor while the portal is on and the instance can mail a sign-in link (mail delivery on, login form on, no captcha).",
  action: "read",
  response: z.object({
    user: z
      .object({
        id: z.string().openapi({
          description: "The customer ID",
          example: "user_01m8rxfrbhfzr9r84qkepvgcsq",
        }),
        name: z.string().openapi({
          description: "The customer's name",
          example: "Jane Doe",
        }),
        email: z.string().nullable().openapi({
          description: "The customer's email. Null when none is known.",
          example: "jane@example.com",
        }),
        avatarUrl: z.string().nullable().openapi({
          description: "The customer's avatar URL. Null when none is set.",
          example: "https://cdn.example.com/avatars/jane.png",
        }),
      })
      .nullable()
      .openapi({
        description: "The identified customer. Null for an anonymous visitor.",
      }),
    canPortalHandoff: z.boolean().openapi({
      description:
        "Whether the widget can take this identified visitor to the portal with a mailed sign-in link",
      example: true,
    }),
  }),
  responseDescription: "The session's visitor",
  handler: async ({ db, caller }) => {
    const [row] = await db
      .select({
        id: customer.id,
        name: customer.name,
        email: customer.email,
        image: customer.image,
        type: principal.type,
        portalConfig: settings.portalConfig,
      })
      .from(principal)
      .innerJoin(customer, eq(customer.id, principal.userId))
      .leftJoin(settings, sql`true`)
      .where(eq(principal.id, caller.principalId!))
      .limit(1);
    const identified = row && row.type !== "anonymous";
    return {
      user: identified
        ? {
            id: row.id,
            name: row.name,
            email: row.email,
            avatarUrl: httpUrl(row.image),
          }
        : null,
      canPortalHandoff: identified
        ? signInLinkAvailable() && portalOn(row.portalConfig)
        : false,
    };
  },
});

const revokeSession = defineQuillsRoute({
  audience: "widget",
  method: "delete",
  path: "/widget/session",
  operationId: "revokeQuillsWidgetSession",
  summary: "Revoke the caller's current widget bearer session",
  description:
    "Deletes only the caller's own active bearer session from server storage so subsequent requests with that token fail with 401.",
  action: "delete",
  rateLimit: { limit: 120, windowSeconds: 600 },
  response: z.object({ revoked: z.literal(true) }),
  responseDescription: "The caller's widget session was revoked",
  event: {
    none: "Ephemeral session teardown only; no shared customer or feedback record changes",
  },
  handler: async ({ db, caller }) => {
    if (caller.sessionTokenHash) {
      await revokeWidgetSession(db, caller.sessionTokenHash);
    }
    return { revoked: true as const };
  },
});

const linkDevice = defineQuillsRoute({
  audience: "widget",
  method: "post",
  path: "/widget/device",
  operationId: "linkQuillsWidgetDevice",
  summary: "Link the visitor's device to the widget session",
  description:
    "Links a device ID to the session's visitor for visitor analytics. Send the widget session token from identifyQuillsWidgetVisitor or createQuillsWidgetAnonymousSession as `Authorization: Bearer <token>`. device is the untrusted device ID from host-page storage, scoped to this workspace; a device already linked to another visitor moves to this one. Earlier unclaimed page views of the device move to the session's visitor. Idempotent. Records no event.",
  action: "update",
  // Not named deviceId: it is a caller-chosen value, not a reference to an existing record.
  body: z.object({
    device: z.string().min(1).max(128).openapi({
      description:
        "The device ID that the widget keeps in host-page storage. Chosen by the client, not a reference to an existing record.",
      example: "d3f1c2a4-5b6e-4f70-8a9b-0c1d2e3f4a5b",
    }),
  }),
  response: z.object({
    linked: z.boolean().openapi({
      description: "Always true on success",
      example: true,
    }),
  }),
  responseDescription: "The device is linked",
  event: {
    none: "Visitor analytics only; no customer or feedback record changes",
  },
  handler: async ({ db, caller, body }) => {
    const principalId = caller.principalId!;
    await db
      .insert(visitorDevices)
      .values({ deviceId: body.device, principalId })
      .onConflictDoUpdate({
        target: [visitorDevices.workspaceId, visitorDevices.deviceId],
        set: { principalId, lastSeenAt: sql`now()` },
      });
    await db
      .update(pageViews)
      .set({ principalId })
      .where(
        and(eq(pageViews.deviceId, body.device), isNull(pageViews.principalId)),
      );
    return { linked: true };
  },
});

const presenceHeartbeat = defineQuillsRoute({
  audience: "widget",
  method: "put",
  path: "/widget/presence",
  operationId: "heartbeatQuillsWidgetPresence",
  summary: "Record active widget visitor presence and read team online status",
  description:
    "Records that the visitor is viewing the widget and returns whether the support team is online. Send the widget session token from identifyQuillsWidgetVisitor or createQuillsWidgetAnonymousSession as `Authorization: Bearer <token>`. Each call refreshes the visitor's heartbeat for streamKey, so chat-to-email continuation waits while the visitor is actively viewing the widget. Records no event. Limited to 120 requests per client IP and workspace per 10 minutes.",
  action: "update",
  rateLimit: { limit: 120, windowSeconds: 600 },
  body: z.object({
    streamKey: z.string().min(1).max(64).openapi({
      description:
        "A client-chosen key for the widget view sending the heartbeat, such as one per open tab",
      example: "tab-7f3a9c",
    }),
  }),
  response: z.object({
    ok: z.literal(true).openapi({
      description: "Always true on success",
      example: true,
    }),
    teamOnline: z.boolean().openapi({
      description:
        "Whether a teammate has a live inbox heartbeat and has not set themselves away",
      example: true,
    }),
  }),
  responseDescription: "Presence updated and team availability status",
  event: {
    none: "Ephemeral presence heartbeat writes no audit event",
  },
  handler: async ({ db, caller, body }) => {
    const principalId = caller.principalId!;
    await db
      .insert(presenceStream)
      .values({
        workspaceKey: "_",
        principalId,
        streamId: body.streamKey,
        isAgent: false,
        heartbeatAt: sql`now()`,
      })
      .onConflictDoUpdate({
        target: [
          presenceStream.workspaceId,
          presenceStream.workspaceKey,
          presenceStream.principalId,
          presenceStream.streamId,
        ],
        set: { heartbeatAt: sql`now()` },
      });
    return { ok: true as const, teamOnline: await agentsOnline(db) };
  },
});

const resumeConversation = defineQuillsRoute({
  audience: "public",
  method: "post",
  path: "/widget/resume",
  operationId: "resumeQuillsWidgetConversation",
  summary: "Resume a widget conversation from a signed email continuation link",
  description:
    "Exchanges a signed 7-day resume token from a chat-to-email continuation message for a fresh 7-day widget session token and the conversation to open. Needs no credential: the resume token is the credential. A conversation that was merged resolves to the conversation it was merged into. Refused when the widget, its messenger tab or its secret is off, when the visitor is blocked, merged or a teammate, or when the anti-spam check blocks the client IP or visitor. Records no event. Limited to 30 attempts per client IP and workspace per 10 minutes.",
  action: "create",
  rateLimit: { limit: 30, windowSeconds: 600 },
  body: z.object({
    resumeToken: z.string().min(10).max(2048).openapi({
      description:
        "The signed resume token from the continuation email link. Valid for 7 days.",
    }),
  }),
  response: z.object({
    sessionToken: z.string().openapi({
      description:
        "A new widget session token for `Authorization: Bearer <token>`, valid for 7 days",
      example: "Xk2v9QpL0sR4tW8yZ1aB3cD5eF7gH9jK2mN4pQ6rS8u",
    }),
    conversationId: z.string().openapi({
      description: "The messenger conversation to open",
      example: "conversation_01m8rxfrbhfzr9r83gw2ecw92z",
    }),
  }),
  responseDescription: "Fresh widget session token and target conversation ID",
  errors: {
    403: "The resume token is invalid or expired, the conversation was marked spam or merged elsewhere, or the visitor is blocked",
    404: "The widget, its messenger tab or its secret is off, or the token's conversation is not a messenger conversation of the visitor",
  },
  allowKeys: ["sessionToken"],
  event: {
    none: "Session resumption creates no domain entity",
  },
  handler: async ({ db, workspaceId, request, body }) => {
    const [cfg] = await db
      .select({
        id: settings.id,
        widgetConfig: settings.widgetConfig,
        widgetSecret: settings.widgetSecret,
        widgetInstalledFirstSeenAt: settings.widgetInstalledFirstSeenAt,
      })
      .from(settings)
      .limit(1);
    if (!cfg || !widgetEnabled(cfg.widgetConfig) || !cfg.widgetSecret) {
      throw new HTTPException(404, { message: "Widget is not enabled" });
    }
    try {
      const parsedCfg = cfg.widgetConfig
        ? (JSON.parse(cfg.widgetConfig) as { tabs?: { messenger?: boolean } })
        : {};
      if (parsedCfg.tabs?.messenger === false) {
        throw new HTTPException(404, { message: "Messenger is not enabled" });
      }
    } catch (err) {
      if (err instanceof HTTPException) throw err;
    }
    const verified = verifyWidgetResumeToken(
      body.resumeToken,
      workspaceId,
      cfg.widgetSecret,
    );
    if (!verified) {
      throw new HTTPException(403, {
        message: "Invalid or expired resume token",
      });
    }
    const [conv] = await db
      .select({
        id: conversations.id,
        visitorPrincipalId: conversations.visitorPrincipalId,
        channel: conversations.channel,
        endReason: conversations.endReason,
        mergedIntoConversationId: conversations.mergedIntoConversationId,
      })
      .from(conversations)
      .where(
        and(
          eq(conversations.id, verified.conversationId as never),
          eq(conversations.visitorPrincipalId, verified.principalId as never),
        ),
      )
      .limit(1);
    if (!conv || conv.channel !== "messenger") {
      throw new HTTPException(404, { message: "Conversation not found" });
    }
    if (conv.endReason === "spam") {
      throw new HTTPException(403, { message: "Conversation is unavailable" });
    }
    const [visitor] = await db
      .select({
        id: principal.id,
        userId: principal.userId,
        role: principal.role,
        kaneoUserId: principal.kaneoUserId,
        blockedAt: principal.blockedAt,
        mergedIntoPrincipalId: principal.mergedIntoPrincipalId,
      })
      .from(principal)
      .where(eq(principal.id, conv.visitorPrincipalId))
      .limit(1);
    if (
      !visitor ||
      visitor.blockedAt ||
      visitor.kaneoUserId ||
      visitor.role !== "user" ||
      visitor.mergedIntoPrincipalId ||
      !visitor.userId
    ) {
      throw new HTTPException(403, { message: "Visitor is blocked" });
    }
    const spamCheck = await isSpamBlocked(db, {
      ip: request.ip,
      principalId: visitor.id,
    });
    if (spamCheck.blocked) {
      throw new HTTPException(403, { message: "Visitor is blocked" });
    }
    let targetConversationId = conv.id;
    if (conv.mergedIntoConversationId) {
      const [mergedTarget] = await db
        .select({
          id: conversations.id,
          visitorPrincipalId: conversations.visitorPrincipalId,
          channel: conversations.channel,
          endReason: conversations.endReason,
        })
        .from(conversations)
        .where(eq(conversations.id, conv.mergedIntoConversationId))
        .limit(1);
      if (
        !mergedTarget ||
        mergedTarget.visitorPrincipalId !== visitor.id ||
        mergedTarget.channel !== "messenger" ||
        mergedTarget.endReason === "spam"
      ) {
        throw new HTTPException(403, {
          message: "Conversation is unavailable",
        });
      }
      targetConversationId = mergedTarget.id;
    }
    const session = await mintWidgetSession(
      db,
      { principalId: visitor.id, customerId: visitor.userId },
      cfg.widgetSecret,
    );
    await markWidgetFirstSeen(db, cfg.id, cfg.widgetInstalledFirstSeenAt);
    return {
      sessionToken: session.token,
      conversationId: targetConversationId,
    };
  },
});

export default apiRouter()
  .openapi(...getSession)
  .openapi(...revokeSession)
  .openapi(...linkDevice)
  .openapi(...presenceHeartbeat)
  .openapi(...resumeConversation);
