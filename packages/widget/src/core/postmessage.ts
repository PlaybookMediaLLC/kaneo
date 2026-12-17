import { outboundMessageSchema, type OutboundMessage } from "./protocol.js";
export type { OutboundMessage } from "./protocol.js";

export type InboundMessage =
  | { type: "quackback:write"; data: unknown }
  | { type: "quackback:init"; data?: unknown }
  | { type: "quackback:identify"; data: unknown }
  | {
      type: "quackback:logout";
      data?: { clearConversationData?: boolean };
    }
  | { type: "quackback:device"; data: string | null }
  | { type: "quackback:metadata"; data: Record<string, string> }
  | { type: "quackback:open"; data?: unknown }
  | { type: "quackback:locale"; data: string }
  | { type: "quackback:theme"; data: "auto" | "light" | "dark" }
  | { type: "quackback:mobile"; data: boolean }
  | {
      type: "quackback:capture-result";
      data: { id: string; image: Blob | null };
    };

export interface BridgeOptions {
  getIframe: () => HTMLIFrameElement | null;
  origin: string;
}

export interface Bridge {
  send(type: InboundMessage["type"], data?: unknown): void;
  onMessage(handler: (msg: OutboundMessage) => void): () => void;
  dispose(): void;
}

function openPort(
  frame: Window,
  origin: string,
  dispatch: (raw: unknown) => void,
): MessagePort | null {
  if (typeof MessageChannel !== "function") return null;
  const channel = new MessageChannel();
  channel.port1.onmessage = (e: MessageEvent) => dispatch(e.data);
  try {
    frame.postMessage({ type: "quackback:connect" }, origin, [channel.port2]);
    return channel.port1;
  } catch {
    channel.port1.close();
    channel.port2.close();
    return null;
  }
}

export function createBridge(opts: BridgeOptions): Bridge {
  const handlers = new Set<(msg: OutboundMessage) => void>();
  let port: MessagePort | null = null;

  const dispatch = (raw: unknown) => {
    const parsed = outboundMessageSchema.safeParse(raw);
    if (!parsed.success) return;
    for (const h of handlers) {
      try {
        h(parsed.data);
      } catch {
        /* swallow */
      }
    }
  };

  const listener = (event: MessageEvent) => {
    if (event.origin !== opts.origin) return;
    const frame = opts.getIframe()?.contentWindow;
    if (!frame || event.source !== frame) return;
    const raw = event.data as { type?: unknown } | null;
    if (!port && raw?.type === "quackback:ready")
      port = openPort(frame, opts.origin, dispatch);
    dispatch(event.data);
  };
  window.addEventListener("message", listener);

  return {
    send(type, data) {
      opts.getIframe()?.contentWindow?.postMessage({ type, data }, opts.origin);
    },
    onMessage(handler) {
      handlers.add(handler);
      return () => {
        handlers.delete(handler);
      };
    },
    dispose() {
      window.removeEventListener("message", listener);
      if (port) {
        port.onmessage = null;
        port.close();
        port = null;
      }
      handlers.clear();
    },
  };
}
