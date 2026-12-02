import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { withQuillsSystemWorkspace } from "../../../database/quills/client";
import {
  conversationMessages,
  conversations,
} from "../../../database/quills/schema/conversation";
import { chatJson, untrusted } from "../provider";
import type { RunOutput, UsageEntry } from "../runs";

export async function translateMessage(
  workspaceId: string,
  input: Record<string, unknown>,
  output: (partial: Partial<RunOutput>) => RunOutput,
): Promise<string | { output: RunOutput; usage: UsageEntry[] }> {
  const [message] = await withQuillsSystemWorkspace(workspaceId, (db) =>
    db
      .select({ content: conversationMessages.content })
      .from(conversationMessages)
      .innerJoin(
        conversations,
        eq(conversations.id, conversationMessages.conversationId),
      )
      .where(
        and(
          eq(conversationMessages.id, String(input.messageId) as never),
          eq(conversations.visibility, "shared"),
          eq(conversations.aiExcluded, false),
          isNull(conversationMessages.deletedAt),
        ),
      ),
  );
  if (!message) return "The message was deleted or AI is disabled";
  const { value: answer, usage } = await chatJson(
    z.object({ text: z.string().min(1).max(20000) }),
    [
      {
        role: "system",
        content: `Translate the message into ${String(input.language).slice(0, 60)}. Keep names, URLs and placeholders. Answer with one JSON object: {"text": string}.`,
      },
      {
        role: "user",
        content: untrusted("message", message.content.slice(0, 10000)),
      },
    ],
    4000,
  );
  return {
    output: output({ text: answer.text }),
    usage: [
      { step: "message_translation", callType: "chat_completion", usage },
    ],
  };
}
