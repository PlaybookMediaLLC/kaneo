import { z } from "zod";
import { run } from "../../utils/mcp-result.js";
import {
  clearableIdArray,
  conversationPath,
  id,
  workspaceId,
  type QuillsToolContext,
} from "./shared.js";

const messageText = z.string().trim().min(1).max(10_000);

function registerReplyConversationTool({
  registerTool,
  client,
}: QuillsToolContext): void {
  registerTool(
    "quills_reply_conversation",
    {
      description:
        "Send a public reply to the customer in an Albus support conversation as yourself. On email conversations this emails the customer; replying to a closed conversation reopens it. Confirm the draft with a teammate before calling.",
      inputSchema: z.object({
        workspaceId,
        conversationId: id("Conversation"),
        content: messageText.describe(
          "Plain-text reply visible to the customer",
        ),
        delaySeconds: z
          .number()
          .int()
          .min(0)
          .max(30)
          .refine(
            (value) => value === 0 || (value >= 5 && value <= 30),
            "delaySeconds must be 0 or between 5 and 30",
          )
          .optional()
          .describe(
            "Optional undo-send delay (0 sends immediately, 5-30 holds)",
          ),
        scheduledAt: z.iso
          .datetime()
          .max(64)
          .optional()
          .describe("Optional future UTC ISO timestamp to schedule sending"),
      }),
    },
    async ({
      workspaceId: ws,
      conversationId,
      content,
      delaySeconds,
      scheduledAt,
    }) =>
      run(() =>
        client.json(conversationPath(ws, conversationId, "/reply"), {
          method: "POST",
          body: JSON.stringify({
            content,
            ...(delaySeconds !== undefined && { delaySeconds }),
            ...(scheduledAt !== undefined && { scheduledAt }),
          }),
        }),
      ),
  );
}

function registerAddConversationNoteTool({
  registerTool,
  client,
}: QuillsToolContext): void {
  registerTool(
    "quills_add_conversation_note",
    {
      description:
        "Add an internal team-only note to an Albus support conversation. Customers never see internal notes. Optionally mention up to 20 teammates by principal ID.",
      inputSchema: z.object({
        workspaceId,
        conversationId: id("Conversation"),
        content: messageText.describe(
          "Internal note visible only to teammates",
        ),
        mentionPrincipalIds: clearableIdArray(
          "Teammate principal",
          20,
        ).optional(),
      }),
    },
    async ({ workspaceId: ws, conversationId, content, mentionPrincipalIds }) =>
      run(() =>
        client.json(conversationPath(ws, conversationId, "/note"), {
          method: "POST",
          body: JSON.stringify({
            content,
            ...(mentionPrincipalIds && { mentionPrincipalIds }),
          }),
        }),
      ),
  );
}

function registerAssignConversationTool({
  registerTool,
  client,
}: QuillsToolContext): void {
  registerTool(
    "quills_assign_conversation",
    {
      description:
        "Assign an Albus support conversation to a teammate ('me' for yourself, a teammate principal ID from quills_list_teammates, or null to unassign).",
      inputSchema: z.object({
        workspaceId,
        conversationId: id("Conversation"),
        assigneePrincipalId: z
          .union([z.literal("me"), id("Teammate principal")])
          .nullable()
          .describe("'me', a teammate principal ID, or null to unassign"),
      }),
    },
    async ({ workspaceId: ws, conversationId, assigneePrincipalId }) =>
      run(() =>
        client.json(conversationPath(ws, conversationId, "/assign"), {
          method: "POST",
          body: JSON.stringify({ assigneePrincipalId }),
        }),
      ),
  );
}

function registerSetConversationStatusTool({
  registerTool,
  client,
}: QuillsToolContext): void {
  registerTool(
    "quills_set_conversation_status",
    {
      description:
        "Set an Albus support conversation's status to 'open', 'snoozed' (until the customer replies), or 'closed'. Use quills_end_conversation when closing with an explicit resolution reason.",
      inputSchema: z.object({
        workspaceId,
        conversationId: id("Conversation"),
        status: z.enum(["open", "snoozed", "closed"]),
      }),
    },
    async ({ workspaceId: ws, conversationId, status }) =>
      run(() =>
        client.json(conversationPath(ws, conversationId, "/status"), {
          method: "POST",
          body: JSON.stringify({ status }),
        }),
      ),
  );
}

function registerEndConversationTool({
  registerTool,
  client,
}: QuillsToolContext): void {
  registerTool(
    "quills_end_conversation",
    {
      description:
        "Close an Albus support conversation with an explicit end reason (resolved, tracked_as_feedback, duplicate, no_response, spam, or other) and optional closing note.",
      inputSchema: z.object({
        workspaceId,
        conversationId: id("Conversation"),
        reason: z.enum([
          "resolved",
          "tracked_as_feedback",
          "duplicate",
          "no_response",
          "spam",
          "other",
        ]),
        note: z.string().trim().max(2000).optional(),
      }),
    },
    async ({ workspaceId: ws, conversationId, reason, note }) =>
      run(() =>
        client.json(conversationPath(ws, conversationId, "/end"), {
          method: "POST",
          body: JSON.stringify({
            reason,
            ...(note !== undefined && { note }),
          }),
        }),
      ),
  );
}

function registerSetConversationPriorityTool({
  registerTool,
  client,
}: QuillsToolContext): void {
  registerTool(
    "quills_set_conversation_priority",
    {
      description:
        "Set the triage priority of an Albus support conversation (none, low, medium, high, or urgent).",
      inputSchema: z.object({
        workspaceId,
        conversationId: id("Conversation"),
        priority: z.enum(["none", "low", "medium", "high", "urgent"]),
      }),
    },
    async ({ workspaceId: ws, conversationId, priority }) =>
      run(() =>
        client.json(conversationPath(ws, conversationId, "/priority"), {
          method: "POST",
          body: JSON.stringify({ priority }),
        }),
      ),
  );
}

export function registerQuillsSupportWriteTools(
  context: QuillsToolContext,
): void {
  registerReplyConversationTool(context);
  registerAddConversationNoteTool(context);
  registerAssignConversationTool(context);
  registerSetConversationStatusTool(context);
  registerEndConversationTool(context);
  registerSetConversationPriorityTool(context);
}
