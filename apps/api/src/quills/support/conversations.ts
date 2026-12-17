import { and, asc, desc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import {
  apiRouter,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { principal } from "../../database/quills/schema/auth";
import { conversationMessages } from "../../database/quills/schema/conversation";
import { defineQuillsRoute } from "../framework/define-route";
import { assertQuillsItemShare } from "../framework/item-share-access";
import { renderTranscriptPdf } from "./conversation-transcript-pdf";
import { listConversations, listFilters } from "./conversation-list";
import {
  conversationDetail,
  conversationItem,
  conversationParams,
  findConversation,
  loadConversation,
} from "./conversation-model";
import { assertTeamVisible, resolveAllowedTeamIds } from "./team-scope";

const listRoute = defineQuillsRoute({
  method: "get",
  path: "/conversations",
  operationId: "listQuillsConversations",
  summary: "List support conversations",
  description:
    "Lists the workspace's conversations one page at a time, in the order of `sort`. Test conversations are always left out. Spam-ended conversations appear only with `view=spam` or `view=archived`, and archived ones only with `view=archived`. `view=mentions` and `view=created_by_me` always refer to the caller. Pass `nextCursor` as `cursor` to get the next page. Writes nothing. Requires the `read` permission. A caller without the `update` permission who belongs to one or more teams sees only conversations assigned to those teams.",
  action: "read",
  callerActions: true,
  query: listFilters,
  response: z.object({
    items: z.array(conversationItem).openapi({
      description: "Conversations on this page, in the requested sort.",
    }),
    nextCursor: z.string().nullable().openapi({
      description:
        "Cursor for the next page: pass it as `cursor`. Null on the last page.",
      example: "conversation_01m8rxv9wze05sk3mqg8q40byn",
    }),
    hasMore: z.boolean().openapi({
      description: "True when more conversations follow this page.",
      example: true,
    }),
  }),
  responseDescription: "One page of conversations",
  errors: {
    404: "The `cursor` conversation doesn't exist in this workspace or isn't visible to the caller",
    409: "Not returned by this route",
  },
  handler: async ({ db, workspaceId, actor, actions, query }) => {
    const allowedTeams = await resolveAllowedTeamIds(
      db,
      workspaceId,
      actor,
      actions,
    );
    return listConversations(db, actor, query, allowedTeams);
  },
});

const getRoute = defineQuillsRoute({
  method: "get",
  path: "/conversations/{conversationId}",
  operationId: "getQuillsConversation",
  summary: "Get a support conversation",
  description:
    "Returns one conversation with its tags, custom attribute values, stored AI summary, satisfaction comment and translation state. Test conversations can be read here. Writes nothing. Requires the `read` permission. A caller without the `update` permission who belongs to one or more teams sees only conversations assigned to those teams; any other conversation returns 404.",
  action: "read",
  allowItemScoped: "read",
  callerActions: true,
  params: conversationParams,
  response: conversationDetail,
  responseDescription: "The conversation",
  errors: {
    404: "The conversation doesn't exist in this workspace or isn't visible to the caller",
    409: "Not returned by this route",
  },
  handler: async ({
    db,
    workspaceId,
    actor,
    actions,
    params,
    isLimitedCollaborator,
  }) => {
    const detail = await loadConversation(db, params.conversationId);
    if (isLimitedCollaborator) {
      await assertQuillsItemShare(
        db,
        actor.userId,
        "conversation",
        params.conversationId,
      );
    } else {
      const allowedTeams = await resolveAllowedTeamIds(
        db,
        workspaceId,
        actor,
        actions,
      );
      assertTeamVisible(allowedTeams, detail.assignedTeamId, "Conversation");
    }
    return detail;
  },
});

const TRANSCRIPT_MAX = 5000;
const transcriptRoute = defineQuillsRoute({
  method: "get",
  path: "/conversations/{conversationId}/transcript",
  operationId: "exportQuillsConversationTranscript",
  summary: "Export a conversation transcript",
  description: `Exports the oldest ${TRANSCRIPT_MAX} sent, undeleted messages with author, time in UTC and internal note labels. Markdown is the default. PDF content is base64-encoded. Both formats include a truncation notice when more messages exist. The read is audited. Requires read permission, team access and visibility to the conversation.`,
  action: "read",
  callerActions: true,
  params: conversationParams,
  query: z.object({
    format: z.enum(["markdown", "pdf"]).default("markdown").openapi({
      description: "Document format. Defaults to Markdown.",
      example: "pdf",
    }),
  }),
  response: z.object({
    filename: z.string().openapi({
      description: "Suggested file name ending in .md or .pdf.",
      example: "conversation-conversation_01m8rxv9wze05sk3mc2x5ss7d8.md",
    }),
    mimeType: z.enum(["text/markdown", "application/pdf"]).openapi({
      description: "Media type of the decoded file.",
      example: "text/markdown",
    }),
    content: z.string().openapi({
      description: "Markdown text or a base64-encoded PDF file.",
      example:
        "# Conversation conversation_01m8rxv9wze05sk3mc2x5ss7d8\n\n- Subject: Can't sign in\n- Status: open\n- Channel: messenger\n- Created: 2026-03-14 08:02 UTC\n\n**Dana Whitfield (visitor)** · 2026-03-14 08:02 UTC\n\nI can't sign in after resetting my password.\n",
    }),
    truncated: z.boolean().openapi({
      description: `True when the conversation has more than ${TRANSCRIPT_MAX} messages and only the first ${TRANSCRIPT_MAX} are included.`,
      example: false,
    }),
  }),
  responseDescription: "The transcript as Markdown or PDF",
  errors: {
    404: "The conversation doesn't exist in this workspace or isn't visible to the caller",
    409: "PDF rendering exceeds the safe size limit. Request Markdown instead.",
  },
  auditRead: ({ params, query }) => ({
    type: "conversation.transcript_exported",
    entityType: "conversation",
    entityId: params.conversationId,
    payload: { format: query.format },
  }),
  handler: async ({ db, workspaceId, actor, actions, params, query }) => {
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
    const rows = await db
      .select({
        senderType: conversationMessages.senderType,
        isInternal: conversationMessages.isInternal,
        content: conversationMessages.content,
        createdAt: conversationMessages.createdAt,
        author: principal.displayName,
      })
      .from(conversationMessages)
      .leftJoin(principal, eq(principal.id, conversationMessages.principalId))
      .where(
        and(
          eq(conversationMessages.conversationId, conversation.id),
          eq(conversationMessages.sendStatus, "sent"),
          isNull(conversationMessages.deletedAt),
        ),
      )
      .orderBy(
        asc(conversationMessages.createdAt),
        asc(conversationMessages.id),
      )
      .limit(TRANSCRIPT_MAX + 1);
    const utc = (date: Date) =>
      `${date.toISOString().slice(0, 16).replace("T", " ")} UTC`;
    const speaker = (row: (typeof rows)[number]) =>
      row.senderType === "system"
        ? "System"
        : `${row.author ?? (row.senderType === "visitor" ? "Visitor" : "Agent")} (${row.senderType === "visitor" ? "visitor" : "agent"})${row.isInternal ? " · internal note" : ""}`;
    const title = `Conversation ${conversation.id}`;
    const details = [
      ...(conversation.subject ? [`Subject: ${conversation.subject}`] : []),
      `Status: ${conversation.status}`,
      `Channel: ${conversation.channel}`,
      `Created: ${utc(conversation.createdAt)}`,
    ];
    const messages = rows.slice(0, TRANSCRIPT_MAX).map((row) => ({
      label: speaker(row),
      timestamp: utc(row.createdAt),
      content: row.content,
      internal: row.isInternal,
    }));
    const truncated = rows.length > TRANSCRIPT_MAX;
    const footer = truncated
      ? `Transcript truncated. Only the first ${TRANSCRIPT_MAX} messages are included.`
      : "";
    const pdf = query.format === "pdf";
    const content = pdf
      ? await renderTranscriptPdf(title, details, messages, footer)
      : [
          `# ${title}`,
          "",
          ...details.map((detail) => `- ${detail}`),
          "",
          ...messages.flatMap((message) => [
            `**${message.label}** · ${message.timestamp}`,
            "",
            message.content,
            "",
          ]),
          ...(footer ? [footer, ""] : []),
        ].join("\n");
    return {
      filename: `conversation-${conversation.id}.${pdf ? "pdf" : "md"}`,
      mimeType: pdf ? ("application/pdf" as const) : ("text/markdown" as const),
      content,
      truncated,
    };
  },
});

const FILES_MAX = 200;
const filesRoute = defineQuillsRoute({
  method: "get",
  path: "/conversations/{conversationId}/files",
  operationId: "listQuillsConversationFiles",
  summary: "List the files attached in a conversation",
  description: `Lists the attachments of the conversation's sent, undeleted messages, internal notes included, newest message first. At most ${FILES_MAX} attachments, with no paging. Writes nothing. Requires the \`read\` permission. A caller without the \`update\` permission who belongs to one or more teams sees only conversations assigned to those teams; any other conversation returns 404.`,
  action: "read",
  callerActions: true,
  params: conversationParams,
  response: z.object({
    items: z
      .array(
        z.object({
          messageId: z.string().openapi({
            description: "ID of the message the file is attached to.",
            example: "conversation_msg_01m8rxv9wze05sk3p3yaky889y",
          }),
          fileId: z.string().nullable().openapi({
            description:
              "ID of the stored file. Null when the attachment has no stored file record.",
            example: "file_01m8rxv9x0e05sk3pey9apwc45",
          }),
          name: z.string().openapi({
            description: "File name.",
            example: "error-screenshot.png",
          }),
          contentType: z.string().openapi({
            description: "MIME type of the file.",
            example: "image/png",
          }),
          size: z.number().openapi({
            description: "File size in bytes.",
            example: 48213,
          }),
          isInternal: z.boolean().openapi({
            description:
              "True when the file is on an internal note, which the customer never sees.",
            example: false,
          }),
          createdAt: responseTimestamp.openapi({
            description:
              "Time the message carrying the file was created, in ISO 8601 UTC.",
            example: "2026-03-14T08:05:31.000Z",
          }),
        }),
      )
      .openapi({
        description: `Attachments, newest message first. At most ${FILES_MAX}.`,
      }),
  }),
  responseDescription: "The conversation's attachments",
  errors: {
    404: "The conversation doesn't exist in this workspace or isn't visible to the caller",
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
    const rows = await db
      .select({
        messageId: conversationMessages.id,
        attachments: conversationMessages.attachments,
        isInternal: conversationMessages.isInternal,
        createdAt: conversationMessages.createdAt,
      })
      .from(conversationMessages)
      .where(
        and(
          eq(conversationMessages.conversationId, conversation.id),
          eq(conversationMessages.sendStatus, "sent"),
          isNull(conversationMessages.deletedAt),
          isNotNull(conversationMessages.attachments),
          sql`jsonb_array_length(${conversationMessages.attachments}) > 0`,
        ),
      )
      .orderBy(
        desc(conversationMessages.createdAt),
        desc(conversationMessages.id),
      )
      .limit(FILES_MAX);
    const items = rows.flatMap((row) =>
      (row.attachments ?? []).map((file) => ({
        messageId: row.messageId,
        fileId: file.fileId ?? null,
        name: file.name,
        contentType: file.contentType,
        size: file.size,
        isInternal: row.isInternal,
        createdAt: row.createdAt,
      })),
    );
    return { items: items.slice(0, FILES_MAX) };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listRoute)
  .openapi(...getRoute)
  .openapi(...transcriptRoute)
  .openapi(...filesRoute);
