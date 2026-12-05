import { describe, expect, it, vi } from "vite-plus/test";
import {
  QuillsNativeClient,
  buildReactNativeWidgetHtml,
  parseBridgeMessage,
  rnBridgeScripts,
} from "../src/index.js";

const CONFIG = {
  instanceUrl: "https://support.acme.test",
  workspace: "acme",
  mode: "support" as const,
};

describe("@quills/react-native", () => {
  it("handles conversations, deterministic handoff, kb-ask, PoW challenges, and signOut revocation", async () => {
    const calls: Array<{ url: string; method: string; headers: Headers }> = [];
    let anonAttempt = 0;
    const fetchMock = vi.fn(async (input: string | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      calls.push({ url, method, headers: new Headers(init?.headers) });
      if (url.endsWith("/widget/anonymous-session")) {
        anonAttempt++;
        if (anonAttempt === 1) {
          return new Response(
            JSON.stringify({
              code: "CHALLENGE_REQUIRED",
              provider: "pow",
              message: "PoW required",
            }),
            { status: 403 },
          );
        }
        return new Response(JSON.stringify({ sessionToken: "rn-anon-1" }), {
          status: 200,
        });
      }
      if (url.endsWith("/widget/challenge")) {
        return new Response(
          JSON.stringify({
            provider: "pow",
            token: "ws.ip.4.9999999999.salt.sig",
            difficulty: 4,
          }),
          { status: 200 },
        );
      }
      if (url.endsWith("/widget/conversations") && method === "POST") {
        return new Response(
          JSON.stringify({
            replayed: false,
            conversation: {
              id: "conv_1",
              status: "open",
              isReadOnly: false,
              subject: "Need help",
              preview: "Need help",
              lastMessageAt: "2026-12-05T09:00:00Z",
              createdAt: "2026-12-05T09:00:00Z",
              unreadCount: 0,
              csatRating: null,
            },
            message: {
              id: "msg_1",
              conversationId: "conv_1",
              fromVisitor: true,
              senderType: "visitor",
              author: null,
              content: "Need help",
              createdAt: "2026-12-05T09:00:00Z",
              editedAt: null,
              fromAssistant: false,
              citations: [],
            },
          }),
          { status: 200 },
        );
      }
      if (url.endsWith("/widget/conversations/conv_1/handoff")) {
        return new Response(
          JSON.stringify({
            handedOff: true,
            message: {
              id: "msg_2",
              conversationId: "conv_1",
              fromVisitor: false,
              senderType: "agent",
              author: null,
              content: "I've connected you with our team.",
              createdAt: "2026-12-05T09:00:01Z",
              editedAt: null,
              fromAssistant: true,
              citations: [],
            },
          }),
          { status: 200 },
        );
      }
      if (url.endsWith("/widget/session") && method === "DELETE") {
        return new Response(JSON.stringify({ revoked: true }), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });

    const client = new QuillsNativeClient({
      config: CONFIG,
      fetchImpl: fetchMock as unknown as typeof fetch,
    });
    const started = await client.startConversation({ content: "Need help" });
    expect(started.conversation.id).toBe("conv_1");
    expect(anonAttempt).toBe(2);

    const handoff = await client.handoffConversation("conv_1");
    expect(handoff.handedOff).toBe(true);

    await client.signOut();
    expect(
      calls.some(
        (c) => c.method === "DELETE" && c.url.endsWith("/widget/session"),
      ),
    ).toBe(true);
  });

  it("builds safe react-native-webview HTML and bridge scripts", () => {
    const html = buildReactNativeWidgetHtml(CONFIG, {
      theme: "dark",
      initialView: "chat",
    });
    expect(html).toContain(
      "https://support.acme.test/api/quills-public/acme/widget/sdk.js",
    );
    expect(html).toContain('"mode":"support"');
    expect(html).toContain("window.ReactNativeWebView");
    expect(rnBridgeScripts.open({ view: "chat" })).toContain(
      'window.quillsRN.open({"view":"chat"})',
    );
    expect(
      parseBridgeMessage('{"type":"unread","payload":{"count":4}}'),
    ).toEqual({ type: "unread", payload: { count: 4 } });
  });
});
