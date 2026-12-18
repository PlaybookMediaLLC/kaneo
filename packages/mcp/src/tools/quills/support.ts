import { z } from "zod";
import { run } from "../../utils/mcp-result.js";
import { registerQuillsSupportWriteTools } from "./support-writes.js";
import {
  conversationPath,
  id,
  page,
  query,
  quillsPath,
  readOnly,
  workspaceId,
  type QuillsToolContext,
} from "./shared.js";

const isoDateTime = z.iso.datetime({ offset: true }).max(64);

const listConversationsInputSchema = z.object({
  workspaceId,
  status: z.enum(["open", "snoozed", "closed"]).optional(),
  priority: z.enum(["none", "low", "medium", "high", "urgent"]).optional(),
  assignee: z
    .union([z.enum(["mine", "unassigned"]), id("Teammate principal")])
    .optional(),
  teamId: id("Team").optional(),
  visitorPrincipalId: id("Visitor principal").optional(),
  tagId: id("Conversation tag").optional(),
  channel: z
    .enum([
      "messenger",
      "email",
      "github",
      "voice",
      "whatsapp",
      "instagram",
      "facebook_messenger",
      "discord",
      "sms",
    ])
    .optional(),
  source: z.string().trim().min(1).max(32).optional(),
  assistant: z.enum(["all", "pending", "escalated", "resolved"]).optional(),
  waitingOnly: z
    .boolean()
    .optional()
    .describe("When true, list only conversations waiting on a team reply"),
  unreadOnly: z
    .boolean()
    .optional()
    .describe(
      "When true, list only conversations with unread customer messages",
    ),
  view: z
    .enum(["all", "mentions", "spam", "created_by_me", "archived"])
    .optional(),
  search: z.string().trim().min(1).max(200).optional(),
  sort: z
    .enum(["recent", "oldest", "created", "waiting", "priority"])
    .optional(),
  updatedSince: isoDateTime.optional(),
  cursor: id("Conversation cursor").optional(),
  limit: page.limit,
});

function registerListConversationsTool({
  registerTool,
  client,
}: QuillsToolContext): void {
  registerTool(
    "quills_list_conversations",
    {
      ...readOnly,
      description:
        "List support conversations in an Albus workspace, with cursor pagination. Pass status='open' and waitingOnly=true (and sort='waiting') to see conversations waiting on the team. Test conversations are excluded, and team-scoped access is enforced by the API.",
      inputSchema: listConversationsInputSchema,
    },
    async ({ workspaceId: ws, ...filters }) =>
      run(() => client.json(quillsPath(ws, `/conversations${query(filters)}`))),
  );
}

function registerGetConversationTool({
  registerTool,
  client,
}: QuillsToolContext): void {
  registerTool(
    "quills_get_conversation",
    {
      ...readOnly,
      description:
        "Get one Albus support conversation with its tags, custom attributes, AI summary, and requester metadata.",
      inputSchema: z.object({
        workspaceId,
        conversationId: id("Conversation"),
      }),
    },
    async ({ workspaceId: ws, conversationId }) =>
      run(() => client.json(conversationPath(ws, conversationId))),
  );
}

function registerListConversationMessagesTool({
  registerTool,
  client,
}: QuillsToolContext): void {
  registerTool(
    "quills_list_conversation_messages",
    {
      ...readOnly,
      description:
        "List messages in an Albus support conversation, newest first. Pass includeInternal=true to also include internal team notes and team-only handoff notices. Pass nextCursor as before to page older messages.",
      inputSchema: z.object({
        workspaceId,
        conversationId: id("Conversation"),
        includeInternal: z
          .boolean()
          .optional()
          .describe(
            "When true, include internal notes and team-only notices (defaults to false)",
          ),
        before: id("Message cursor").optional(),
        limit: page.limit,
      }),
    },
    async ({
      workspaceId: ws,
      conversationId,
      includeInternal,
      before,
      limit,
    }) =>
      run(() =>
        client.json(
          conversationPath(
            ws,
            conversationId,
            `/messages${query({ includeInternal, before, limit })}`,
          ),
        ),
      ),
  );
}

export function registerQuillsSupportTools(context: QuillsToolContext): void {
  registerListConversationsTool(context);
  registerGetConversationTool(context);
  registerListConversationMessagesTool(context);
  registerQuillsSupportWriteTools(context);
}
