import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import type { AuthService } from "../auth/auth-service.js";
import { KaneoClient } from "../kaneo/client.js";
import { registerTools } from "./register.js";

const API_KEY = "kaneo_test_secret_key_456";
type Handler = (args: Record<string, unknown>) => Promise<{
  content: Array<{ type: string; text: string }>;
  isError?: boolean;
}>;

function setup(
  reply: (request: Request) => Response = () => Response.json({ ok: true }),
) {
  const requests: Request[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string, init?: RequestInit) => {
      const request = new Request(input, init);
      requests.push(request.clone());
      return reply(request);
    }),
  );
  const auth = {
    usingApiKey: true,
    getAccessToken: async () => API_KEY,
    clearToken: async () => undefined,
  } as unknown as AuthService;
  const client = new KaneoClient({ baseUrl: "https://kaneo.test", auth });
  const tools = new Map<string, Handler>();
  const configs = new Map<
    string,
    { annotations?: { readOnlyHint?: boolean } }
  >();
  registerTools(
    {
      registerTool: (name, config, handler) => {
        configs.set(name, config);
        tools.set(name, handler as Handler);
      },
    },
    { client },
  );
  const call = (name: string, args: Record<string, unknown>) => {
    const tool = tools.get(name);
    if (!tool) throw new Error(`No tool ${name}`);
    return tool(args);
  };
  return { requests, call, configs };
}

afterEach(() => vi.unstubAllGlobals());

describe("Albus support, help-center, directory, and merge MCP tools", () => {
  it("routes support, help-center, directory, and merge calls to the exact teammate REST endpoints", async () => {
    const { requests, call } = setup();
    const ws = "ws_1";
    const cases: Array<
      [string, Record<string, unknown>, string, string, unknown?]
    > = [
      [
        "quills_list_conversations",
        {
          workspaceId: ws,
          status: "open",
          channel: "whatsapp",
          waitingOnly: true,
          unreadOnly: false,
          assignee: "unassigned",
          sort: "waiting",
          limit: 20,
        },
        "GET",
        "/api/quills/ws_1/conversations?status=open&assignee=unassigned&channel=whatsapp&waitingOnly=true&unreadOnly=false&sort=waiting&limit=20",
      ],
      [
        "quills_get_conversation",
        { workspaceId: ws, conversationId: "conversation_1" },
        "GET",
        "/api/quills/ws_1/conversations/conversation_1",
      ],
      [
        "quills_list_conversation_messages",
        {
          workspaceId: ws,
          conversationId: "conversation_1",
          includeInternal: true,
          before: "conversation_msg_9",
          limit: 50,
        },
        "GET",
        "/api/quills/ws_1/conversations/conversation_1/messages?includeInternal=true&before=conversation_msg_9&limit=50",
      ],
      [
        "quills_reply_conversation",
        {
          workspaceId: ws,
          conversationId: "conversation_1",
          content: "We are investigating this now.",
          delaySeconds: 0,
        },
        "POST",
        "/api/quills/ws_1/conversations/conversation_1/reply",
        { content: "We are investigating this now.", delaySeconds: 0 },
      ],
      [
        "quills_add_conversation_note",
        {
          workspaceId: ws,
          conversationId: "conversation_1",
          content: "Checking billing logs",
          mentionPrincipalIds: ["principal_2"],
        },
        "POST",
        "/api/quills/ws_1/conversations/conversation_1/note",
        {
          content: "Checking billing logs",
          mentionPrincipalIds: ["principal_2"],
        },
      ],
      [
        "quills_add_conversation_note",
        {
          workspaceId: ws,
          conversationId: "conversation_1",
          content: "Internal follow-up without mentions",
          mentionPrincipalIds: [],
        },
        "POST",
        "/api/quills/ws_1/conversations/conversation_1/note",
        {
          content: "Internal follow-up without mentions",
          mentionPrincipalIds: [],
        },
      ],
      [
        "quills_assign_conversation",
        {
          workspaceId: ws,
          conversationId: "conversation_1",
          assigneePrincipalId: "me",
        },
        "POST",
        "/api/quills/ws_1/conversations/conversation_1/assign",
        { assigneePrincipalId: "me" },
      ],
      [
        "quills_assign_conversation",
        {
          workspaceId: ws,
          conversationId: "conversation_1",
          assigneePrincipalId: null,
        },
        "POST",
        "/api/quills/ws_1/conversations/conversation_1/assign",
        { assigneePrincipalId: null },
      ],
      [
        "quills_set_conversation_status",
        {
          workspaceId: ws,
          conversationId: "conversation_1",
          status: "snoozed",
        },
        "POST",
        "/api/quills/ws_1/conversations/conversation_1/status",
        { status: "snoozed" },
      ],
      [
        "quills_end_conversation",
        {
          workspaceId: ws,
          conversationId: "conversation_1",
          reason: "resolved",
          note: "Customer confirmed fix.",
        },
        "POST",
        "/api/quills/ws_1/conversations/conversation_1/end",
        { reason: "resolved", note: "Customer confirmed fix." },
      ],
      [
        "quills_set_conversation_priority",
        {
          workspaceId: ws,
          conversationId: "conversation_1",
          priority: "high",
        },
        "POST",
        "/api/quills/ws_1/conversations/conversation_1/priority",
        { priority: "high" },
      ],
      [
        "quills_list_help_categories",
        { workspaceId: ws, deleted: false, limit: 50, offset: 0 },
        "GET",
        "/api/quills/ws_1/help-center/categories?deleted=false&limit=50&offset=0",
      ],
      [
        "quills_list_help_articles",
        {
          workspaceId: ws,
          status: "published",
          search: "invite teammate",
          limit: 10,
        },
        "GET",
        "/api/quills/ws_1/help-center/articles?status=published&search=invite+teammate&limit=10",
      ],
      [
        "quills_get_help_article",
        { workspaceId: ws, articleId: "article_1" },
        "GET",
        "/api/quills/ws_1/help-center/articles/article_1",
      ],
      [
        "quills_create_help_article",
        {
          workspaceId: ws,
          title: "Invite a teammate",
          content: "## Steps\n\nOpen Settings -> Members.",
          categoryId: "kb_category_1",
        },
        "POST",
        "/api/quills/ws_1/help-center/articles",
        {
          title: "Invite a teammate",
          content: "## Steps\n\nOpen Settings -> Members.",
          categoryId: "kb_category_1",
        },
      ],
      [
        "quills_update_help_article",
        {
          workspaceId: ws,
          articleId: "article_1",
          published: true,
        },
        "PATCH",
        "/api/quills/ws_1/help-center/articles/article_1",
        { published: true },
      ],
      [
        "quills_get_context",
        { workspaceId: ws },
        "GET",
        "/api/quills/ws_1/context",
      ],
      [
        "quills_list_teammates",
        { workspaceId: ws, search: "priya", limit: 25 },
        "GET",
        "/api/quills/ws_1/principals?search=priya&limit=25",
      ],
      [
        "quills_list_users",
        {
          workspaceId: ws,
          search: "dana",
          lifecycle: "users",
          verified: true,
          limit: 10,
        },
        "GET",
        "/api/quills/ws_1/users?search=dana&lifecycle=users&verified=true&limit=10",
      ],
      [
        "quills_get_user",
        { workspaceId: ws, principalId: "principal_9" },
        "GET",
        "/api/quills/ws_1/users/principal_9",
      ],
      [
        "quills_find_users_by_email",
        { workspaceId: ws, email: "Dana@Example.com" },
        "GET",
        "/api/quills/ws_1/users/by-email?email=dana%40example.com",
      ],
      [
        "quills_list_companies",
        { workspaceId: ws, search: "acme", plan: "Scale", limit: 20 },
        "GET",
        "/api/quills/ws_1/companies?search=acme&plan=Scale&limit=20",
      ],
      [
        "quills_get_company",
        { workspaceId: ws, companyId: "company_7" },
        "GET",
        "/api/quills/ws_1/companies/company_7",
      ],
      [
        "quills_merge_post",
        { workspaceId: ws, postId: "post_dup", canonicalPostId: "post_main" },
        "POST",
        "/api/quills/ws_1/posts/post_dup/merge",
        { canonicalPostId: "post_main" },
      ],
    ];

    for (const [tool, args, method, expectedPath, expectedBody] of cases) {
      const result = await call(tool, args);
      expect(
        result.isError,
        `${tool} returned error: ${result.content[0]?.text}`,
      ).toBe(false);
      const req = requests.at(-1)!;
      const url = new URL(req.url);
      expect(req.method, tool).toBe(method);
      expect(`${url.pathname}${url.search}`, tool).toBe(expectedPath);
      expect(req.headers.get("authorization"), tool).toBe(`Bearer ${API_KEY}`);
      if (expectedBody !== undefined) {
        expect(await req.json(), tool).toEqual(expectedBody);
      }
    }
  });

  it("rejects invalid IDs, empty updates, self-merges, and out-of-range inputs before hitting the API", async () => {
    const { requests, call } = setup();

    const invalidCases: Array<[string, Record<string, unknown>]> = [
      [
        "quills_get_conversation",
        { workspaceId: "ws_1", conversationId: "../other" },
      ],
      [
        "quills_reply_conversation",
        { workspaceId: "ws_1", conversationId: "conv_1", content: "   " },
      ],
      [
        "quills_reply_conversation",
        {
          workspaceId: "ws_1",
          conversationId: "conv_1",
          content: "Hi",
          delaySeconds: 2,
        },
      ],
      [
        "quills_reply_conversation",
        {
          workspaceId: "ws_1",
          conversationId: "conv_1",
          content: "Hi",
          delaySeconds: 99,
        },
      ],
      [
        "quills_add_conversation_note",
        {
          workspaceId: "ws_1",
          conversationId: "conv_1",
          content: "Duplicate mention",
          mentionPrincipalIds: ["principal_1", "principal_1"],
        },
      ],
      [
        "quills_update_help_article",
        { workspaceId: "ws_1", articleId: "article_1" },
      ],
      [
        "quills_create_help_article",
        {
          workspaceId: "ws_1",
          title: "Bad slug",
          content: "Body",
          slug: "INVALID SLUG!",
        },
      ],
      [
        "quills_merge_post",
        { workspaceId: "ws_1", postId: "post_1", canonicalPostId: "post_1" },
      ],
      [
        "quills_find_users_by_email",
        { workspaceId: "ws_1", email: "not-an-email" },
      ],
      ["quills_list_conversations", { workspaceId: "ws_1", limit: 101 }],
    ];

    for (const [tool, args] of invalidCases) {
      const result = await call(tool, args);
      expect(result.isError, `${tool} should fail validation`).toBe(true);
    }
    expect(requests).toHaveLength(0);
  });

  it("propagates API denials without leaking the caller's token", async () => {
    const { call } = setup(() =>
      Response.json(
        { message: "Forbidden: missing quills:update", code: "FORBIDDEN" },
        { status: 403 },
      ),
    );
    const result = await call("quills_reply_conversation", {
      workspaceId: "ws_1",
      conversationId: "conv_1",
      content: "Hello",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Forbidden");
    expect(result.content[0]?.text).not.toContain(API_KEY);
  });

  it("marks read-only tools with readOnlyHint and keeps write tools unmarked", () => {
    const { configs } = setup();
    const readTools = [
      "quills_list_conversations",
      "quills_get_conversation",
      "quills_list_conversation_messages",
      "quills_list_help_categories",
      "quills_list_help_articles",
      "quills_get_help_article",
      "quills_get_context",
      "quills_list_teammates",
      "quills_list_users",
      "quills_get_user",
      "quills_find_users_by_email",
      "quills_list_companies",
      "quills_get_company",
    ];
    const writeTools = [
      "quills_reply_conversation",
      "quills_add_conversation_note",
      "quills_assign_conversation",
      "quills_set_conversation_status",
      "quills_end_conversation",
      "quills_set_conversation_priority",
      "quills_create_help_article",
      "quills_update_help_article",
      "quills_merge_post",
    ];
    for (const name of readTools) {
      expect(configs.get(name)?.annotations?.readOnlyHint, name).toBe(true);
    }
    for (const name of writeTools) {
      expect(
        configs.get(name)?.annotations?.readOnlyHint,
        name,
      ).toBeUndefined();
    }
  });
});
