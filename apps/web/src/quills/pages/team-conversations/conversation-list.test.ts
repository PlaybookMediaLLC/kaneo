import { describe, expect, it } from "vite-plus/test";
import { getConversationFixture } from "../../api/team/get-conversation.fixture";
import {
  conversationHref,
  listHref,
  listQuery,
  peopleById,
  readContext,
  rowData,
  type Conversation,
  type SavedView,
} from "./conversation-list";

it("keeps the product when opening a thread or restoring a saved view", () => {
  const productId = "support_product_01m8rxv9wze05sk3nqtd18s18g";
  const context = readContext({ productId }, "all");
  expect(listQuery(context)).toMatchObject({ productId });
  expect(listHref("org", context)).toContain("productId=" + productId);
  expect(conversationHref("org", "thread", context)).toContain(
    "productId=" + productId,
  );
  expect(
    listQuery(readContext({}), saved([{ field: "product", value: productId }])),
  ).toMatchObject({ productId });
});
// A detail response is a list row with more fields.
const conversation = (values: Partial<Conversation> = {}): Conversation => ({
  ...getConversationFixture.ok(),
  ...values,
});
const saved = (rules: SavedView["filters"]["rules"]): SavedView => ({
  id: "view_test_1",
  name: "Urgent billing",
  filters: { rules },
  sort: null,
  isShared: true,
  isPinned: true,
  createdByPrincipalId: null,
});

describe("conversation list", () => {
  it("reads the list context and falls back on unknown values", () => {
    expect(
      readContext({ status: "spam", savedView: "view_1", q: "export" }, "mine"),
    ).toEqual({
      view: "mine",
      status: "spam",
      savedView: "view_1",
      search: "export",
    });
    expect(
      readContext({ view: "other", status: 3, savedView: "", q: true }),
    ).toEqual({
      view: "all",
      status: "any",
      savedView: undefined,
      search: undefined,
    });
    expect(readContext({}, "open").status).toBe("open");
    // The router reads "?q=42" as a number.
    expect(readContext({ q: 42 }).search).toBe("42");
  });

  it("filters a view by its assignee, status and search, newest first", () => {
    expect(
      listQuery({ view: "mine", status: "closed", search: "refund" }),
    ).toEqual({
      sort: "recent",
      limit: "50",
      search: "refund",
      assignee: "mine",
      status: "closed",
    });
    expect(listQuery({ view: "open", status: "open" })).toEqual({
      sort: "recent",
      limit: "50",
      status: "open",
    });
    expect(listQuery({ view: "all", status: "any" })).toEqual({
      sort: "recent",
      limit: "50",
    });
  });

  it("lists spam through the spam view of the API", () => {
    expect(listQuery({ view: "all", status: "spam" })).toEqual({
      sort: "recent",
      limit: "50",
      view: "spam",
    });
  });

  it("lists archived conversations through the archived view of the API", () => {
    expect(listQuery({ view: "all", status: "archived" })).toEqual({
      limit: "50",
      sort: "recent",
      view: "archived",
    });
  });

  it("lists unread conversations of any status through unreadOnly", () => {
    expect(listQuery({ view: "all", status: "unread" })).toEqual({
      limit: "50",
      sort: "recent",
      unreadOnly: "true",
    });
  });

  it("lists the open conversations that wait for a team reply in the queue", () => {
    expect(listQuery({ view: "queue", status: "closed" })).toEqual({
      sort: "waiting",
      limit: "50",
      status: "open",
      waitingOnly: "true",
    });
  });

  it("applies a saved view's rules instead of the status filter", () => {
    const view = saved([
      { field: "priority", value: "urgent" },
      { field: "assignee", value: "me" },
      { field: "tag", value: "tag_1" },
      { field: "waiting", value: true },
      { field: "attribute", key: "plan", operator: "eq", value: "pro" },
    ]);
    expect(
      listQuery(
        { view: "unassigned", status: "open" },
        { ...view, sort: "waiting" },
      ),
    ).toEqual({
      sort: "waiting",
      limit: "50",
      assignee: "mine",
      priority: "urgent",
      tagId: "tag_1",
      waitingOnly: "true",
    });
    expect(
      listQuery(
        { view: "queue", status: "open" },
        saved([{ field: "tag", value: "tag_2" }]),
      ),
    ).toEqual({ sort: "recent", limit: "50", tagId: "tag_2" });
    expect(
      listQuery(
        { view: "all", status: "any" },
        saved([
          { field: "unread", value: true },
          { field: "archived", value: true },
        ]),
      ),
    ).toEqual({
      sort: "recent",
      limit: "50",
      unreadOnly: "true",
      view: "archived",
    });
  });

  it("names the customer, the title and the assignee of a row", () => {
    const people = peopleById([
      {
        id: "principal_1",
        userId: "user_1",
        name: "Ada",
        avatarUrl: null,
        role: "member",
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    ]);
    expect(
      rowData(
        conversation({
          visitorEmail: "grace@example.test",
          visitorAvatarUrl: "/api/user/avatar/grace",
          lastMessagePreview: "Export fails",
          assignedAgentPrincipalId: "principal_1",
          unreadCount: 2,
          tags: [{ id: "tag_1", name: "Billing", color: "gray" }],
        }),
        people,
        { unknown: "Unknown", resolved: "Resolved", spam: "Spam" },
      ),
    ).toMatchObject({
      person: {
        name: "grace@example.test",
        avatarUrl: "/api/user/avatar/grace",
      },
      preview: "Export fails",
      badge: null,
      assignee: { name: "Ada" },
      unread: true,
    });
    expect(
      rowData(
        conversation({
          subject: "Refund",
          status: "closed",
          lastMessagePreview:
            "**Thanks**, see [the docs](https://example.test)",
        }),
        people,
        { unknown: "Unknown", resolved: "Resolved", spam: "Spam" },
      ),
    ).toMatchObject({
      person: { name: "Unknown" },
      title: "Refund",
      preview: "Thanks, see the docs",
      assignee: null,
      badge: { label: "Resolved", tone: "success" },
    });
    expect(
      rowData(conversation({ status: "closed", endReason: "spam" }), people, {
        unknown: "Unknown",
        resolved: "Resolved",
        spam: "Spam",
      }).badge,
    ).toMatchObject({ label: "Spam", tone: "error" });
  });

  it("labels the product without repeating an automatically generated subject", () => {
    expect(
      rowData(
        conversation({
          productName: "Shots",
          subject: "Export fails",
          lastMessagePreview: "Export fails",
        }),
        new Map(),
        { unknown: "Unknown", resolved: "Resolved", spam: "Spam" },
      ),
    ).toMatchObject({ title: "Shots", preview: "Export fails" });
  });

  it("keeps the list in the address of a conversation and back", () => {
    const context = {
      view: "mine",
      status: "snoozed",
      savedView: "v 1",
      search: "a&b",
    } as const;
    expect(conversationHref("w 1", "c/1", context)).toBe(
      "/feedback/w%201/conversations/c%2F1?view=mine&status=snoozed&savedView=v+1&q=a%26b",
    );
    expect(listHref("w", { view: "all", status: "open" })).toBe(
      "/feedback/w/conversations/all?status=open",
    );
    expect(
      listHref("w", { view: "queue", status: "open" }, { next: "true" }),
    ).toBe("/feedback/w/conversations/queue?status=open&next=true");
  });

  it("reads, queries, and preserves channel filters in URLs", () => {
    expect(readContext({ channel: "voice" }, "all")).toEqual({
      view: "all",
      status: "any",
      savedView: undefined,
      search: undefined,
      channel: "voice",
    });
    expect(readContext({ channel: "invalid" }, "all").channel).toBeUndefined();
    expect(
      listQuery({ view: "all", status: "any", channel: "whatsapp" }),
    ).toEqual({
      sort: "recent",
      limit: "50",
      channel: "whatsapp",
    });
    expect(listHref("w", { view: "all", status: "any", channel: "sms" })).toBe(
      "/feedback/w/conversations/all?status=any&channel=sms",
    );
  });
});
