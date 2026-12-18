import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import type { AuthService } from "../auth/auth-service.js";
import { KaneoClient } from "../kaneo/client.js";
import { registerTools } from "./register.js";

// The Quills tools against a mocked HTTP boundary: the real client, a stubbed fetch.

const API_KEY = "kaneo_test_secret_key_123";
type Handler = (args: Record<string, unknown>) => Promise<{
  content: Array<{ type: string; text: string }>;
  isError?: boolean;
}>;

function setup(reply: (request: Request) => Response) {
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
  registerTools(
    {
      registerTool: (name, _config, handler) =>
        tools.set(name, handler as Handler),
    },
    { client },
  );
  const call = (name: string, args: Record<string, unknown>) => {
    const tool = tools.get(name);
    if (!tool) throw new Error(`No tool ${name}`);
    return tool(args);
  };
  return { requests, call, tools };
}
const ok = (body: unknown) => () => Response.json(body);

afterEach(() => vi.unstubAllGlobals());

describe("Albus MCP tools", () => {
  it("registers the Albus tools", () => {
    const { tools } = setup(ok({}));
    expect(
      [...tools.keys()].filter((name) => name.startsWith("quills_")),
    ).toEqual([
      "quills_list_boards",
      "quills_list_statuses",
      "quills_list_tags",
      "quills_list_posts",
      "quills_get_post",
      "quills_create_post",
      "quills_add_proxy_vote",
      "quills_add_comment",
      "quills_set_post_status",
      "quills_update_post_tags",
      "quills_merge_post",
      "quills_list_feedback_signals",
      "quills_find_similar_feedback",
      "quills_list_conversations",
      "quills_get_conversation",
      "quills_list_conversation_messages",
      "quills_reply_conversation",
      "quills_add_conversation_note",
      "quills_assign_conversation",
      "quills_set_conversation_status",
      "quills_end_conversation",
      "quills_set_conversation_priority",
      "quills_list_help_categories",
      "quills_list_help_articles",
      "quills_get_help_article",
      "quills_create_help_article",
      "quills_update_help_article",
      "quills_draft_changelog",
      "quills_list_changelog",
      "quills_get_changelog",
      "quills_list_changelog_categories",
      "quills_create_changelog",
      "quills_update_changelog",
      "quills_list_releases",
      "quills_verify_release",
      "quills_get_context",
      "quills_list_teammates",
      "quills_list_users",
      "quills_get_user",
      "quills_find_users_by_email",
      "quills_find_user_by_external_id",
      "quills_list_companies",
      "quills_get_company",
    ]);
    expect(tools.has("get_task_customer_context")).toBe(true);
    expect(tools.has("quills_approve_release")).toBe(false);
  });

  it("calls the teammate REST routes with the caller's API key", async () => {
    const { requests, call } = setup(ok({ items: [] }));
    const ws = "ws_1";
    const cases: Array<
      [string, Record<string, unknown>, string, string, unknown?]
    > = [
      [
        "quills_list_boards",
        { workspaceId: ws },
        "GET",
        "/api/quills/ws_1/boards",
      ],
      [
        "quills_list_statuses",
        { workspaceId: ws, limit: 10 },
        "GET",
        "/api/quills/ws_1/statuses?limit=10",
      ],
      [
        "quills_list_tags",
        { workspaceId: ws, limit: 25, offset: 5 },
        "GET",
        "/api/quills/ws_1/tags?limit=25&offset=5",
      ],
      [
        "quills_list_posts",
        {
          workspaceId: ws,
          boardId: "board_1",
          statusId: "post_status_1",
          tagId: "post_tag_1",
          search: "dark mode",
          sort: "trending",
          cursor: "post_99",
          limit: 5,
        },
        "GET",
        "/api/quills/ws_1/posts?boardIds=board_1&statusIds=post_status_1&tagIds=post_tag_1&search=dark+mode&sort=trending&cursor=post_99&limit=5",
      ],
      [
        "quills_get_post",
        { workspaceId: ws, postId: "post_1" },
        "GET",
        "/api/quills/ws_1/posts/post_1",
      ],
      [
        "get_task_customer_context",
        { workspaceId: ws, taskId: "task_1" },
        "GET",
        "/api/quills/ws_1/tasks/task_1/customer-context",
      ],
      [
        "quills_find_similar_feedback",
        { workspaceId: ws, q: "dark mode", limit: 5 },
        "GET",
        "/api/quills/ws_1/posts/similar?q=dark+mode&limit=5",
      ],
      [
        "quills_create_post",
        {
          workspaceId: ws,
          boardId: "board_1",
          title: "Dark mode",
          content: "Please",
        },
        "POST",
        "/api/quills/ws_1/posts",
        { boardId: "board_1", title: "Dark mode", content: "Please" },
      ],
      [
        "quills_create_post",
        {
          workspaceId: ws,
          boardId: "board_1",
          title: "Dark mode",
          customFields: { plan: "Pro", seats: 3, areas: ["UI"], ok: true },
        },
        "POST",
        "/api/quills/ws_1/posts",
        {
          boardId: "board_1",
          title: "Dark mode",
          customFields: { plan: "Pro", seats: 3, areas: ["UI"], ok: true },
        },
      ],
      [
        "quills_add_proxy_vote",
        { workspaceId: ws, postId: "post_1", principalId: "principal_9" },
        "PUT",
        "/api/quills/ws_1/posts/post_1/voters/principal_9",
      ],
      [
        "quills_add_proxy_vote",
        {
          workspaceId: ws,
          postId: "post_1",
          principalId: "principal_9",
          source: "call",
        },
        "PUT",
        "/api/quills/ws_1/posts/post_1/voters/principal_9?source=call",
      ],
      [
        "quills_create_post",
        {
          workspaceId: ws,
          boardId: "board_1",
          title: "SSO",
          authorPrincipalId: "principal_9",
          source: "meeting",
        },
        "POST",
        "/api/quills/ws_1/posts",
        {
          boardId: "board_1",
          title: "SSO",
          authorPrincipalId: "principal_9",
          source: "meeting",
        },
      ],
      [
        "quills_list_posts",
        {
          workspaceId: ws,
          sort: "stale",
          minVotes: 2,
          minMrrCents: 10000,
          segmentId: "segment_1",
          minScore: 5,
        },
        "GET",
        "/api/quills/ws_1/posts?sort=stale&minVotes=2&minMrrCents=10000&segmentIds=segment_1&minScore=5",
      ],
      [
        "quills_add_comment",
        {
          workspaceId: ws,
          postId: "post_1",
          content: "On the roadmap",
          isPrivate: false,
        },
        "POST",
        "/api/quills/ws_1/posts/post_1/comments",
        { content: "On the roadmap", isPrivate: false },
      ],
      [
        "quills_set_post_status",
        { workspaceId: ws, postId: "post_1", statusId: "post_status_2" },
        "PUT",
        "/api/quills/ws_1/posts/post_1/status",
        { statusId: "post_status_2" },
      ],
      [
        "quills_update_post_tags",
        {
          workspaceId: ws,
          postId: "post_1",
          addTagIds: ["post_tag_1"],
          removeTagIds: ["post_tag_2"],
        },
        "PATCH",
        "/api/quills/ws_1/posts/post_1/tags",
        { addTagIds: ["post_tag_1"], removeTagIds: ["post_tag_2"] },
      ],
      [
        "quills_list_feedback_signals",
        {
          workspaceId: ws,
          status: "pending",
          source: "ticket",
          limit: 20,
          offset: 40,
        },
        "GET",
        "/api/quills/ws_1/feedback-signals?status=pending&source=ticket&limit=20&offset=40",
      ],
      [
        "quills_draft_changelog",
        { workspaceId: ws, postIds: ["post_1", "post_2"] },
        "POST",
        "/api/quills/ws_1/changelog/drafts",
        { postIds: ["post_1", "post_2"] },
      ],
      [
        "quills_list_changelog",
        {
          workspaceId: ws,
          status: "published",
          sort: "oldest",
          categoryIds: ["cat_1", "cat_2"],
          search: "billing",
          cursor: "changelog_1",
          limit: 10,
        },
        "GET",
        "/api/quills/ws_1/changelog?status=published&sort=oldest&categoryIds=cat_1%2Ccat_2&search=billing&cursor=changelog_1&limit=10",
      ],
      [
        "quills_get_changelog",
        { workspaceId: ws, entryId: "changelog_1" },
        "GET",
        "/api/quills/ws_1/changelog/changelog_1",
      ],
      [
        "quills_list_changelog_categories",
        { workspaceId: ws, limit: 20, offset: 0 },
        "GET",
        "/api/quills/ws_1/changelog/categories?limit=20&offset=0",
      ],
      [
        "quills_create_changelog",
        {
          workspaceId: ws,
          title: "Release v1.2.0",
          content: "Shipped multi-brand scoping.",
          linkedPostIds: ["post_1"],
          categoryIds: ["cat_1"],
        },
        "POST",
        "/api/quills/ws_1/changelog",
        {
          title: "Release v1.2.0",
          content: "Shipped multi-brand scoping.",
          publishState: { type: "draft" },
          linkedPostIds: ["post_1"],
          categoryIds: ["cat_1"],
        },
      ],
      [
        "quills_update_changelog",
        {
          workspaceId: ws,
          entryId: "changelog_1",
          status: "published",
          notify: false,
          addLinkedPostIds: ["post_2"],
          removeLinkedPostIds: ["post_1"],
          displayDate: null,
        },
        "PATCH",
        "/api/quills/ws_1/changelog/changelog_1",
        {
          publishState: { type: "published" },
          displayDate: null,
          notify: false,
          addLinkedPostIds: ["post_2"],
          removeLinkedPostIds: ["post_1"],
        },
      ],
      [
        "quills_list_releases",
        { workspaceId: ws, status: "draft", version: "v1.2.0" },
        "GET",
        "/api/quills/ws_1/releases?status=draft&version=v1.2.0",
      ],
      [
        "quills_verify_release",
        {
          workspaceId: ws,
          version: "v1.2.0",
          title: "Release v1.2.0",
          content: "Release notes",
          source: "github_release",
          externalUrl: "https://github.com/org/repo/releases/tag/v1.2.0",
          commitSha: "a".repeat(40),
          taskIds: ["task_1"],
          postIds: ["post_1"],
          ticketIds: ["ticket_1"],
        },
        "POST",
        "/api/quills/ws_1/releases/verify",
        {
          version: "v1.2.0",
          title: "Release v1.2.0",
          content: "Release notes",
          source: "github_release",
          externalUrl: "https://github.com/org/repo/releases/tag/v1.2.0",
          commitSha: "a".repeat(40),
          taskIds: ["task_1"],
          postIds: ["post_1"],
          ticketIds: ["ticket_1"],
        },
      ],
      [
        "quills_find_user_by_external_id",
        { workspaceId: ws, externalId: "org/user+1?foo=bar" },
        "GET",
        "/api/quills/ws_1/users/by-external-id?externalId=org%2Fuser%2B1%3Ffoo%3Dbar",
      ],
    ];
    for (const [name, args, method, path, body] of cases) {
      const result = await call(name, args);
      expect([name, result.isError]).toEqual([name, false]);
      const request = requests.at(-1)!;
      const url = new URL(request.url);
      expect([name, request.method, `${url.pathname}${url.search}`]).toEqual([
        name,
        method,
        path,
      ]);
      expect(request.headers.get("authorization")).toBe(`Bearer ${API_KEY}`);
      if (body !== undefined) expect(await request.json()).toEqual(body);
    }

    // Verify quills_create_changelog sends idempotencyKey in BOTH body and Idempotency-Key header.
    const ciResult = await call("quills_create_changelog", {
      workspaceId: ws,
      title: "CI Release v2.0.0",
      content: "Published from CI",
      status: "published",
      notify: true,
      idempotencyKey: "release:v2.0.0:run-1",
    });
    expect(ciResult.isError).toBe(false);
    const ciReq = requests.at(-1)!;
    expect(ciReq.headers.get("idempotency-key")).toBe("release:v2.0.0:run-1");
    expect(await ciReq.json()).toEqual({
      title: "CI Release v2.0.0",
      content: "Published from CI",
      publishState: { type: "published" },
      notify: true,
      idempotencyKey: "release:v2.0.0:run-1",
    });
  });

  it("rejects unbounded, path-changing, or guardrail-violating input before any request", async () => {
    const { requests, call } = setup(ok({}));
    const bad: Array<[string, Record<string, unknown>]> = [
      ["quills_get_post", { workspaceId: "ws_1", postId: "../boards" }],
      ["quills_get_post", { workspaceId: "ws/1", postId: "post_1" }],
      ["quills_list_posts", { workspaceId: "ws_1", limit: 1000 }],
      ["quills_list_posts", { workspaceId: "ws_1", search: "x".repeat(201) }],
      [
        "quills_create_post",
        { workspaceId: "ws_1", boardId: "board_1", title: "" },
      ],
      [
        "quills_add_comment",
        { workspaceId: "ws_1", postId: "post_1", content: "Hi" },
      ],
      [
        "quills_add_comment",
        {
          workspaceId: "ws_1",
          postId: "post_1",
          content: "x".repeat(5001),
          isPrivate: true,
        },
      ],
      ["quills_update_post_tags", { workspaceId: "ws_1", postId: "post_1" }],
      [
        "quills_update_post_tags",
        {
          workspaceId: "ws_1",
          postId: "post_1",
          addTagIds: ["tag_1"],
          removeTagIds: ["tag_1"],
        },
      ],
      [
        "quills_list_feedback_signals",
        { workspaceId: "ws_1", status: "merged" },
      ],
      ["quills_draft_changelog", { workspaceId: "ws_1", postIds: [] }],
      [
        "quills_draft_changelog",
        { workspaceId: "ws_1", postIds: ["post_1", "post_1"] },
      ],
      [
        "quills_draft_changelog",
        {
          workspaceId: "ws_1",
          postIds: Array.from({ length: 26 }, (_, i) => `post_${i}`),
        },
      ],
      [
        "quills_create_changelog",
        {
          workspaceId: "ws_1",
          title: "Missing notify",
          content: "Body",
          status: "published",
        },
      ],
      [
        "quills_create_changelog",
        {
          workspaceId: "ws_1",
          title: "Scheduled missing date",
          content: "Body",
          status: "scheduled",
        },
      ],
      [
        "quills_create_changelog",
        {
          workspaceId: "ws_1",
          title: "Draft with date",
          content: "Body",
          status: "draft",
          publishAt: "2027-01-01T00:00:00Z",
        },
      ],
      [
        "quills_create_changelog",
        {
          workspaceId: "ws_1",
          title: "Bad key",
          content: "Body",
          idempotencyKey: "has space\r\n",
        },
      ],
      [
        "quills_update_changelog",
        { workspaceId: "ws_1", entryId: "changelog_1" },
      ],
      [
        "quills_update_changelog",
        {
          workspaceId: "ws_1",
          entryId: "changelog_1",
          status: "published",
        },
      ],
      [
        "quills_update_changelog",
        {
          workspaceId: "ws_1",
          entryId: "changelog_1",
          publishAt: "2027-01-01T00:00:00Z",
        },
      ],
      [
        "quills_update_changelog",
        {
          workspaceId: "ws_1",
          entryId: "changelog_1",
          addLinkedPostIds: ["post_1"],
          removeLinkedPostIds: ["post_1"],
        },
      ],
      [
        "quills_verify_release",
        {
          workspaceId: "ws_1",
          version: "v1.0.0",
          externalUrl: "javascript:alert(1)",
        },
      ],
      [
        "quills_find_user_by_external_id",
        { workspaceId: "ws_1", externalId: "   " },
      ],
      [
        "get_task_customer_context",
        { workspaceId: "ws_1", taskId: "../other" },
      ],
      [
        "quills_find_similar_feedback",
        { workspaceId: "ws_1", q: "a", limit: 5 },
      ],
      [
        "quills_find_similar_feedback",
        { workspaceId: "ws_1", q: "dark mode", limit: 50 },
      ],
    ];
    for (const [name, args] of bad) {
      const result = await call(name, args);
      expect([name, result.isError]).toEqual([name, true]);
    }
    expect(requests).toHaveLength(0);
  });

  it("returns the API's denial as an error without the credential", async () => {
    const { call } = setup(() =>
      Response.json(
        { message: "Insufficient API key scope", code: "API_KEY_SCOPE" },
        { status: 403 },
      ),
    );
    const result = await call("quills_set_post_status", {
      workspaceId: "ws_1",
      postId: "post_1",
      statusId: "post_status_2",
    });
    expect(result.isError).toBe(true);
    const text = result.content[0]!.text;
    expect(JSON.parse(text).error).toContain("Insufficient API key scope");
    expect(text).not.toContain(API_KEY);
  });
});
