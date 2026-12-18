import { requireSurface } from "../support/customer/model";
import { productSelector, productRoute, missing } from "../products/model";
import { productBoards } from "../../database/quills/schema/support-products";
import {
  viewerFor,
  visibleBoards,
  allows,
  held,
} from "../portal/feedback/viewer";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { apiRouter, z } from "../../openapi";
import { settings } from "../../database/quills/schema/auth";
import { boards } from "../../database/quills/schema/boards";
import {
  conversationMessages,
  conversations,
} from "../../database/quills/schema/conversation";
import { posts, postVotes } from "../../database/quills/schema/posts";
import { postStatuses } from "../../database/quills/schema/statuses";
import { verifyIdentityToken, widgetEnabled } from "../framework/audience";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import { bool, parseJson, str } from "../settings/area";
import { identifyCustomer } from "./identify-customer";

// Single-call identified submission for desktop shells, CLIs, and backend relays.
// Verifies the HS256 ssoToken, upserts the customer principal, and creates either
// a feedback post or a support conversation in one HTTP round-trip.

async function verifySubmission(db: Database, ssoToken: string) {
  const [config] = await db
    .select({
      widgetConfig: settings.widgetConfig,
      widgetSecret: settings.widgetSecret,
    })
    .from(settings)
    .limit(1);
  if (!widgetEnabled(config?.widgetConfig ?? null)) {
    throw new HTTPException(403, { message: "Widget is not enabled" });
  }
  if (!config?.widgetSecret) {
    throw new HTTPException(403, {
      message: "Widget identify is not configured",
    });
  }
  const raw = verifyIdentityToken(ssoToken, config.widgetSecret);
  if (!raw) {
    throw new HTTPException(403, { message: "Invalid or expired ssoToken" });
  }

  return { config, raw };
}

async function resolveBoard(
  db: Database,
  input: {
    principalId: (typeof posts.$inferInsert)["principalId"];
    destination?: Awaited<ReturnType<typeof productRoute>>;
    boardSlug: string | undefined;
    defaultBoard: string | undefined;
    title: string | undefined;
    content: string;
    metadata: Record<string, string> | undefined;
  },
) {
  const viewer = await viewerFor(db, "widget", {
    principalId: input.principalId ?? null,
    account: null,
    customerId: null,
  });
  const candidates = (await visibleBoards(db, viewer)).filter((b) =>
    allows(viewer, b.access, "submit"),
  );
  const links = input.destination
    ? await db
        .select()
        .from(productBoards)
        .where(eq(productBoards.productId, input.destination.id))
        .limit(2)
    : null;
  const eligible = candidates.filter(
    (b) =>
      !links ||
      links.some(
        (link) =>
          link.boardId === b.id && (input.boardSlug || !link.membersOnly),
      ),
  );
  let board = eligible.find(
    (b) => b.slug === (input.boardSlug ?? input.defaultBoard),
  );
  if (!board && !input.boardSlug && eligible.length) {
    const [oldest] = await db
      .select({ id: boards.id })
      .from(boards)
      .where(
        inArray(
          boards.id,
          eligible.map((b) => b.id),
        ),
      )
      .orderBy(asc(boards.createdAt))
      .limit(1);
    board = eligible.find((b) => b.id === oldest?.id);
  }
  if (!board) throw missing();
  return { board, viewer };
}
async function createSubmittedPost(
  db: Database,
  input: Parameters<typeof resolveBoard>[1],
) {
  const { board, viewer } = await resolveBoard(db, input);
  const title = input.title ?? input.content.slice(0, 80);
  const [statusRow] = await db
    .select({ id: postStatuses.id })
    .from(postStatuses)
    .where(
      and(eq(postStatuses.isDefault, true), isNull(postStatuses.deletedAt)),
    )
    .limit(1);
  const [created] = await db
    .insert(posts)
    .values({
      boardId: board.id,
      title,
      moderationState: held(
        viewer,
        board.access,
        "post",
        title + "\n" + input.content,
      )
        ? "pending"
        : "published",
      content: input.content,
      principalId: input.principalId,
      statusId: statusRow?.id ?? null,
      voteCount: viewer.isTest ? 0 : 1,
      widgetMetadata: input.metadata ?? null,
    })
    .returning({ id: posts.id });
  await db
    .insert(postVotes)
    .values({ postId: created!.id, principalId: input.principalId })
    .onConflictDoNothing();
  return { id: created!.id, boardSlug: board.slug };
}

async function createSubmittedConversation(
  db: Database,
  input: {
    destination?: Awaited<ReturnType<typeof productRoute>>;
    principalId: (typeof conversations.$inferInsert)["visitorPrincipalId"];
    title: string | undefined;
    content: string;
    metadata: Record<string, string> | undefined;
  },
) {
  const [conv] = await db
    .insert(conversations)
    .values({
      visitorPrincipalId: input.principalId,
      productId: input.destination?.id,
      assignedTeamId: input.destination?.teamId,
      source: "widget",
      channel: "messenger",
      status: "open",
      subject: input.title ?? input.content.slice(0, 100),
      lastMessagePreview: input.content.slice(0, 200),
      waitingSince: new Date(),
      customAttributes: input.metadata ?? {},
    })
    .returning({ id: conversations.id });
  const [msg] = await db
    .insert(conversationMessages)
    .values({
      conversationId: conv!.id,
      principalId: input.principalId,
      senderType: "visitor",
      content: input.content,
    })
    .returning({ id: conversationMessages.id });
  return { id: conv!.id, messageId: msg!.id };
}

const warningSchema = z.object({
  code: z.enum([
    "ATTRIBUTE_IGNORED",
    "SEGMENT_IGNORED",
    "COMPANY_IGNORED",
    "COMPANY_DOMAIN_IGNORED",
  ]),
  field: z.string(),
});

const submit = defineQuillsRoute({
  audience: "widget",
  signIn: false,
  method: "post",
  path: "/widget/submit",
  operationId: "submitQuillsWidgetItem",
  summary:
    "Submit an identified feedback post or support conversation in one call",
  description:
    'Verifies the host-signed HS256 `ssoToken`, identifies or creates the customer, and creates either a feedback post (`kind: "post"`) or a support conversation (`kind: "conversation"`) in a single HTTP request. Designed for desktop apps, CLIs, and backend relays that do not want to manage a separate identify + session + board lookup flow. Limited to 60 attempts per client IP and workspace per 15 minutes.',
  action: "create",
  rateLimit: { limit: 60, windowSeconds: 15 * 60 },
  body: z.object({
    product: productSelector,
    ssoToken: z.string().min(1).max(8192).openapi({
      description:
        "An HS256 JWT that the host app's backend signed with the widget secret",
    }),
    kind: z.enum(["post", "conversation"]).openapi({
      description:
        "Whether to create a feedback post or a support conversation",
      example: "post",
    }),
    boardSlug: z.string().trim().min(1).max(100).optional().openapi({
      description:
        'Board slug for `kind: "post"`. Defaults to the workspace default board or first active board.',
      example: "bug-reports",
    }),
    title: z.string().trim().min(1).max(200).optional().openapi({
      description:
        "Post title or conversation subject. Defaults to a trimmed excerpt of `content`.",
      example: "Export button freezes on large tables",
    }),
    content: z.string().trim().min(1).max(10_000).openapi({
      description: "Feedback post body or initial support message.",
      example:
        "Clicking Export CSV with >5,000 rows stalls the desktop window.",
    }),
    metadata: z
      .record(z.string().min(1).max(64), z.string().max(500))
      .refine(
        (m) => Object.keys(m).length <= 32,
        "At most 32 metadata entries are allowed",
      )
      .optional()
      .openapi({
        description:
          "Optional string key-value context attached to the post or conversation (up to 32 entries, e.g. appVersion, surface).",
        example: { surface: "desktop", appVersion: "1.4.2" },
      }),
  }),
  response: z.object({
    kind: z.enum(["post", "conversation"]).openapi({ example: "post" }),
    id: z.string().openapi({
      description: "Created post ID or conversation ID",
      example: "post_01m8rxfrbhfzr9r837k90wcggm",
    }),
    boardSlug: z.string().nullable().openapi({
      description: "Target board slug when `kind` is `post`, else null",
      example: "bug-reports",
    }),
    messageId: z.string().nullable().openapi({
      description:
        "Initial message ID when `kind` is `conversation`, else null",
      example: null,
    }),
    principalId: z.string().openapi({
      description: "Identified customer's principal ID",
      example: "principal_01m8rxfrbhfzr9r84aes8ej5z4",
    }),
    warnings: z.array(warningSchema).openapi({
      description: "Non-fatal identity claim warnings, if any",
    }),
  }),
  responseDescription: "The created feedback post or support conversation",
  errors: {
    403: "The widget is off, no widget secret is set, the ssoToken is invalid or expired, or the person is blocked",
    404: "The requested board does not exist or no feedback boards are configured",
    409: "The email belongs to another customer",
  },
  event: (_input, result) => ({
    type: result.kind === "post" ? "post.created" : "conversation.created",
    entityType: result.kind === "post" ? "post" : "conversation",
    entityId: result.id,
    payload:
      result.kind === "conversation" && result.messageId
        ? { messageId: result.messageId }
        : undefined,
  }),
  handler: async ({ db, body, caller }) => {
    const { config, raw } = await verifySubmission(db, body.ssoToken);
    if (body.kind === "conversation")
      await requireSurface(db, "widget", caller, "messenger");
    const destination = body.product
      ? await productRoute(db, body.product)
      : undefined;
    const storedWidget = parseJson(config.widgetConfig);
    const { person, warnings } = await identifyCustomer(db, raw, {
      autoRegisterTraits: bool(storedWidget.autoRegisterTraits, false),
    });

    if (body.kind === "post") {
      const created = await createSubmittedPost(db, {
        principalId: person.id,
        destination,
        boardSlug: body.boardSlug,
        defaultBoard: str(storedWidget.defaultBoard),
        title: body.title,
        content: body.content,
        metadata: body.metadata,
      });
      return {
        kind: "post" as const,
        id: created.id,
        boardSlug: created.boardSlug,
        messageId: null,
        principalId: person.id,
        warnings,
      };
    }

    const created = await createSubmittedConversation(db, {
      destination,
      principalId: person.id,
      title: body.title,
      content: body.content,
      metadata: body.metadata,
    });
    return {
      kind: "conversation" as const,
      id: created.id,
      boardSlug: null,
      messageId: created.messageId,
      principalId: person.id,
      warnings,
    };
  },
});

export default apiRouter().openapi(...submit);
