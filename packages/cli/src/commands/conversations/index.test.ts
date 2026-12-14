import * as NodeServices from "@effect/platform-node/NodeServices";
import { Effect, Layer, Option, Result } from "effect";
import { describe, expect, it } from "vite-plus/test";
import { KaneoApi, KaneoApiLayer } from "../../api/kaneo-api.js";
import { Output } from "../../output/output.js";
import { Session } from "../../services/session.js";
import {
  captureOutput,
  fakeHttpClient,
  json,
  memoryConfigStore,
  type RecordedRequest,
  type Responder,
  testSession,
} from "../../testing/test-layers.js";
import { runConversationsGet } from "./get.js";
import { runConversationsSearch } from "./search.js";

function runEffect<A, E>(
  effect: Effect.Effect<
    A,
    E,
    KaneoApi | Session | Output | NodeServices.NodeServices
  >,
  respond: Responder,
) {
  const recorded: RecordedRequest[] = [];
  const output = captureOutput("json");
  const session = testSession({
    apiUrl: "https://api.example.test",
    webUrl: "https://api.example.test",
  });
  const api = KaneoApiLayer.pipe(
    Layer.provide(
      Layer.mergeAll(
        fakeHttpClient(respond, recorded),
        session,
        memoryConfigStore().layer,
      ),
    ),
  );
  const result = Effect.runPromise(
    Effect.result(
      effect.pipe(
        Effect.provide(
          Layer.mergeAll(api, session, output.layer, NodeServices.layer),
        ),
      ),
    ),
  );
  return { recorded, output, result };
}

describe("conversations commands", () => {
  it("searches conversations with filters and emits NDJSON", async () => {
    const { recorded, output, result } = runEffect(
      runConversationsSearch({
        query: Option.some("refund"),
        status: Option.some("open"),
        channel: Option.some("email"),
        priority: Option.some("high"),
        limit: Option.some(10),
        ranked: false,
        ndjson: true,
      }),
      () =>
        json({
          items: [
            {
              id: "conv_1",
              status: "open",
              priority: "high",
              channel: "email",
              subject: "Refund request",
            },
          ],
          nextCursor: null,
          hasMore: false,
        }),
    );

    expect(Result.isSuccess(await result)).toBe(true);
    const url = new URL(recorded[0]!.url);
    expect(url.pathname).toBe("/api/quills/ws_1/conversations");
    expect(url.searchParams.get("search")).toBe("refund");
    expect(url.searchParams.get("status")).toBe("open");
    expect(url.searchParams.get("channel")).toBe("email");
    expect(url.searchParams.get("priority")).toBe("high");
    expect(url.searchParams.get("limit")).toBe("10");

    const lines = output.stdout
      .join("")
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    expect(lines).toHaveLength(1);
    expect(lines[0].id).toBe("conv_1");
  });

  it("supports all shipped conversation channels such as whatsapp and sms", async () => {
    const { recorded, result } = runEffect(
      runConversationsSearch({
        query: Option.none(),
        status: Option.none(),
        channel: Option.some("facebook_messenger"),
        priority: Option.none(),
        limit: Option.none(),
        ranked: false,
        ndjson: false,
      }),
      () => json({ items: [], nextCursor: null, hasMore: false }),
    );

    expect(Result.isSuccess(await result)).toBe(true);
    expect(new URL(recorded[0]!.url).searchParams.get("channel")).toBe(
      "facebook_messenger",
    );
  });

  it("supports --ranked search via /search?kind=conversation", async () => {
    const { recorded, output, result } = runEffect(
      runConversationsSearch({
        query: Option.some("password reset"),
        status: Option.none(),
        channel: Option.none(),
        priority: Option.none(),
        limit: Option.some(5),
        ranked: true,
        ndjson: false,
      }),
      () =>
        json({
          results: [
            {
              kind: "conversation",
              id: "conv_2",
              title: "Password reset broken",
              excerpt: "cannot reset my password",
              score: 3.1,
            },
          ],
          hasMore: false,
        }),
    );

    expect(Result.isSuccess(await result)).toBe(true);
    const url = new URL(recorded[0]!.url);
    expect(url.pathname).toBe("/api/quills/ws_1/search");
    expect(url.searchParams.get("kind")).toBe("conversation");
    expect(url.searchParams.get("q")).toBe("password reset");
    expect(JSON.parse(output.stdout.join(""))[0].id).toBe("conv_2");
  });

  it("gets a conversation with --messages, --include-internal, and --transcript", async () => {
    const { recorded, output, result } = runEffect(
      runConversationsGet({
        id: "conv_1",
        messages: true,
        includeInternal: true,
        transcript: true,
      }),
      (req) => {
        const pathname = new URL(req.url).pathname;
        if (pathname === "/api/quills/ws_1/conversations/conv_1") {
          return json({
            id: "conv_1",
            subject: "Cannot sign in",
            status: "open",
            channel: "messenger",
            priority: "high",
          });
        }
        if (pathname === "/api/quills/ws_1/conversations/conv_1/messages") {
          return json({
            items: [
              {
                id: "msg_1",
                senderType: "visitor",
                isInternal: false,
                authorName: "Dana",
                content: "Need help logging in",
              },
              {
                id: "msg_2",
                senderType: "agent",
                isInternal: true,
                authorName: "Ada",
                content: "Checked account status",
              },
            ],
            nextCursor: null,
            hasMore: false,
          });
        }
        if (pathname === "/api/quills/ws_1/conversations/conv_1/transcript") {
          return json({
            filename: "conversation-conv_1.md",
            mimeType: "text/markdown",
            content: "# Conversation conv_1\n\nNeed help logging in",
            truncated: false,
          });
        }
        return json({ message: "not found" }, 404);
      },
    );

    expect(Result.isSuccess(await result)).toBe(true);
    const msgReq = recorded.find((r) => r.url.includes("/messages"));
    expect(new URL(msgReq!.url).searchParams.get("includeInternal")).toBe(
      "true",
    );

    const parsed = JSON.parse(output.stdout.join(""));
    expect(parsed.conversation.id).toBe("conv_1");
    expect(parsed.messages).toHaveLength(2);
    expect(parsed.transcript.filename).toBe("conversation-conv_1.md");
  });
});
