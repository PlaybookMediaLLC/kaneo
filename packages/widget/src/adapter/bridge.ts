import * as z from "zod/mini";
import { identitySchema, type RuntimeIdentity } from "../core/options.js";
import { WIDGET_VIEWS, type OutboundMessage } from "../core/protocol.js";

const viewSchema = z.enum(WIDGET_VIEWS);

/** What the iframe accepts from the SDK. Other inbound types (device, mobile) have no route yet. */
export type ParentMessage =
  | {
      type: "write";
      id: string;
      body: string;
      signature: string;
      teammateId: string;
    }
  | {
      type: "identify";
      identity: RuntimeIdentity | null | "invalid";
    }
  | { type: "logout"; clearConversationData: boolean }
  | { type: "open"; target: z.infer<typeof openSchema> }
  | { type: "locale"; locale: string }
  | { type: "theme"; theme: "auto" | "light" | "dark" }
  /** The host app's metadata and the page URL, for the next feedback post or message. */
  | { type: "metadata"; metadata: Record<string, string> }
  /** The answer to a capture request: a PNG of the host page, or null. */
  | { type: "capture"; id: string; image: Blob | null };

/** The API's bounds for post metadata: 20 keys of at most 64 characters, values of at most 500. */
export const METADATA_KEYS = 20;
const metadataOf = (data: unknown): Record<string, string> =>
  data && typeof data === "object" && !Array.isArray(data)
    ? Object.fromEntries(
        Object.entries(data)
          .filter(
            (entry): entry is [string, string] =>
              entry[0].trim().length > 0 &&
              entry[0].length <= 64 &&
              typeof entry[1] === "string",
          )
          .slice(0, METADATA_KEYS)
          .map(([key, value]) => [key, value.slice(0, 500)]),
      )
    : {};

/** `quackback:logout` clears the stored conversation only when `data.clearConversationData` is true. */
const clearsConversationData = (data: unknown) =>
  Boolean(
    data &&
    typeof data === "object" &&
    (data as { clearConversationData?: unknown }).clearConversationData ===
      true,
  );

type Envelope = { type?: unknown; data?: unknown };

/** A TypeID, UUID or slug. No dots or slashes, so a deep link cannot move up the API path. */
const ref = z.string().check(z.regex(/^[A-Za-z0-9_-]{1,200}$/));
// Composer text is bounded like a post: a title of 200 and a body of 10,000 characters.
const text = (max: number) => z.string().check(z.maxLength(max));
const openSchema = z.object({
  view: z.optional(viewSchema),
  postId: z.optional(ref),
  articleId: z.optional(ref),
  entryId: z.optional(ref),
  conversationId: z.optional(ref),
  title: z.optional(text(200)),
  body: z.optional(text(10_000)),
  board: z.optional(ref),
  query: z.optional(text(200)),
  category: z.optional(text(200)),
});

const PARENT_DECODERS: Record<string, (data: unknown) => ParentMessage | null> =
  {
    "quackback:write": (data) => {
      const parsed = z
        .object({
          id: ref,
          body: text(2000),
          signature: text(4096),
          teammateId: ref,
        })
        .safeParse(data);
      return parsed.success ? { type: "write", ...parsed.data } : null;
    },
    "quackback:identify": (data) => {
      const parsed = identitySchema.safeParse(data);
      return {
        type: "identify",
        identity:
          data === null ? null : parsed.success ? parsed.data : "invalid",
      };
    },
    "quackback:logout": (data) => ({
      type: "logout",
      clearConversationData: clearsConversationData(data),
    }),
    "quackback:open": (data) => {
      // A bad target still opens the panel; only the deep link is dropped (fail closed).
      const parsed = openSchema.safeParse(data ?? {});
      return { type: "open", target: parsed.success ? parsed.data : {} };
    },
    "quackback:locale": (data) =>
      typeof data === "string"
        ? { type: "locale", locale: data.slice(0, 35) }
        : null,
    "quackback:theme": (data) =>
      data === "auto" || data === "light" || data === "dark"
        ? { type: "theme", theme: data }
        : null,
    "quackback:metadata": (data) => ({
      type: "metadata",
      metadata: metadataOf(data),
    }),
    "quackback:capture-result": (data) => {
      const { id, image } = (data ?? {}) as { id?: unknown; image?: unknown };
      return typeof id === "string"
        ? { type: "capture", id, image: image instanceof Blob ? image : null }
        : null;
    },
  };

function decodeParentMessage(
  type: unknown,
  data: unknown,
): ParentMessage | null {
  if (typeof type !== "string") return null;
  const decoder = PARENT_DECODERS[type];
  return decoder ? decoder(data) : null;
}

/**
 * The iframe side of the quackback:* protocol. Only the parent window may talk to the widget,
 * and its first message fixes the host origin; replies go to that origin only. The ready
 * message carries no data, so it goes out before the origin is known.
 */
export function createParentBridge(
  onMessage: (message: ParentMessage) => void,
) {
  let origin: string | null = null;
  let port: MessagePort | null = null;
  const listener = (event: MessageEvent) => {
    if (window.parent === window || event.source !== window.parent) return;
    if (origin === null) origin = event.origin;
    else if (event.origin !== origin) return;
    const { type, data } = (event.data ?? {}) as Envelope;
    if (type === "quackback:connect" && event.ports?.[0]) {
      port?.close();
      port = event.ports[0];
      return;
    }
    const decoded = decodeParentMessage(type, data);
    if (decoded) onMessage(decoded);
  };
  window.addEventListener("message", listener);
  return {
    ready() {
      if (window.parent !== window)
        window.parent.postMessage({ type: "quackback:ready" }, "*");
    },
    post(message: OutboundMessage) {
      if (port) {
        port.postMessage(message);
        return;
      }
      if (origin !== null && origin !== "null") {
        window.parent.postMessage(message, origin);
      }
    },
    dispose() {
      window.removeEventListener("message", listener);
      if (port) {
        port.close();
        port = null;
      }
    },
  };
}
export type ParentBridge = ReturnType<typeof createParentBridge>;
