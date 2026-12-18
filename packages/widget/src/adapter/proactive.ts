import type { Api } from "./api.js";
import type { ParentMessage } from "./bridge.js";
import type { OutboundMessage } from "../core/protocol.js";

export async function postWrite(
  api: Api,
  message: Extract<ParentMessage, { type: "write" }>,
): Promise<OutboundMessage> {
  const { id, body, teammateId, signature } = message;
  const type = "quackback:write-result" as const;
  try {
    const { conversationId, messageId, name, avatarUrl } = await api.request<{
      conversationId: string;
      messageId: string;
      name: string | null;
      avatarUrl: string | null;
    }>("POST", "/widget/write", { body, teammateId, signature });
    const preview = body.length > 120 ? body.slice(0, 119) + "…" : body;
    return {
      type,
      id,
      success: true,
      conversationId,
      messageId,
      preview: name ? name.slice(0, 80) + ": " + preview : preview,
      avatarUrl,
    };
  } catch {
    return { type, id, success: false };
  }
}
