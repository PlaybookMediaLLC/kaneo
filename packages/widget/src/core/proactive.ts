import type { OutboundMessage } from "./protocol.js";
import type { LauncherHandle } from "./launcher.js";
import type { WidgetWrite, WriteResult } from "../types.js";

type Receipt = Extract<OutboundMessage, { type: "quackback:write-result" }>;
type Pending = {
  id: string;
  visitor: string;
  timer: ReturnType<typeof setTimeout>;
  resolve: (value: WriteResult) => void;
};
export function proactiveWrites() {
  let pending: Pending | undefined;
  let sequence = 0;
  const seen = new Set<string>();
  function settle(result: WriteResult = { success: false }) {
    if (!pending) return;
    clearTimeout(pending.timer);
    pending.resolve(result);
    pending = undefined;
  }
  return {
    cancel: () => settle(),
    start(
      input: WidgetWrite,
      visitor: string,
      send: (payload: WidgetWrite & { id: string }) => void,
    ): Promise<WriteResult> {
      if (
        pending ||
        !input?.body?.trim() ||
        !input.signature ||
        !input.teammateId
      )
        return Promise.resolve({ success: false });
      return new Promise((resolve) => {
        const id = String(++sequence);
        pending = {
          id,
          visitor,
          resolve,
          timer: setTimeout(() => settle(), 15000),
        };
        send({ ...input, id });
      });
    },
    receive(
      receipt: Receipt,
      visitor: string | undefined,
      scope: string,
      launcher: LauncherHandle | null,
      open: (id: string) => void,
    ) {
      if (!pending || pending.id !== receipt.id) return;
      if (!receipt.success || !visitor || visitor !== pending.visitor)
        return settle();
      const { conversationId, messageId, preview, avatarUrl } = receipt;
      settle({ success: true, conversationId, messageId });
      if (!launcher || !first(scope + ":" + visitor, seen)) return;
      launcher.announce(preview, () => open(conversationId), avatarUrl);
    },
  };
}

function first(visitor: string, seen: Set<string>) {
  if (seen.has(visitor)) return false;
  seen.add(visitor);
  try {
    const key = "quills:write:" + visitor;
    if (sessionStorage.getItem(key)) return false;
    sessionStorage.setItem(key, "1");
  } catch {
    /* session storage is optional */
  }
  return true;
}
