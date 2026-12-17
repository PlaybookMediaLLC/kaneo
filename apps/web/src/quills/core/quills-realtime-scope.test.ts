import { describe, expect, it } from "vite-plus/test";
import {
  affectsQuillsLinks,
  matchesQuillsEntityChange,
  matchesShareRevocationEviction,
  needsFullQuillsInvalidation,
} from "./quills-realtime-scope";

describe("quills realtime invalidation scoping", () => {
  it("falls back to full invalidation when entityType is omitted or broad", () => {
    expect(needsFullQuillsInvalidation(new Set([null]))).toBe(true);
    expect(needsFullQuillsInvalidation(new Set(["settings"]))).toBe(true);
    expect(needsFullQuillsInvalidation(new Set(["conversation"]))).toBe(false);
    expect(
      needsFullQuillsInvalidation(
        new Set([
          "comment",
          "tag",
          "merge_suggestion",
          "changelog",
          "article",
          "status_group",
          "email_mailbox",
          "conversation_share",
          "conversation_draft",
        ]),
      ),
    ).toBe(false);
  });

  it("refreshes portal board visibility in this workspace when segment membership changes", () => {
    const changed = new Set(["segment"]);
    const key = ["quills", "ws", "me", "feedback", "listPortalBoards"];
    expect(matchesQuillsEntityChange(key, "ws", "me", changed)).toBe(true);
    expect(matchesQuillsEntityChange(key, "other", "me", changed)).toBe(false);
    expect(matchesQuillsEntityChange(key, "ws", "other", changed)).toBe(false);
  });

  it("refreshes workflow results only in the affected conversation scope", () => {
    const changed = new Set(["conversation"]);
    const matches = (operation: string, ws = "ws", user = "me") =>
      matchesQuillsEntityChange(
        ["quills", ws, user, "team", operation, null],
        "ws",
        "me",
        changed,
      );
    for (const operation of [
      "previewWorkflow",
      "listWorkflowRuns",
      "getWorkflowEffectiveness",
    ]) {
      expect(matches(operation)).toBe(true);
      expect(matches(operation, "other")).toBe(false);
      expect(matches(operation, "ws", "other")).toBe(false);
    }
    expect(matches("getWorkflow")).toBe(false);
  });

  it("matches link-affecting entity types for quills-links invalidation", () => {
    expect(affectsQuillsLinks(new Set(["post"]))).toBe(true);
    expect(affectsQuillsLinks(new Set(["board"]))).toBe(true);
    expect(affectsQuillsLinks(new Set(["ticket"]))).toBe(true);
    expect(affectsQuillsLinks(new Set(["work_item_link"]))).toBe(true);
    expect(affectsQuillsLinks(new Set(["project_status_map"]))).toBe(true);
    expect(affectsQuillsLinks(new Set(["conversation_message"]))).toBe(false);
    expect(affectsQuillsLinks(new Set(["article"]))).toBe(false);
  });

  it("scopes real outbox entity types to their matching operations", () => {
    expect(
      matchesQuillsEntityChange(
        ["quills", "ws1", "u1", "team", "listMergeSuggestions", null],
        "ws1",
        "u1",
        new Set(["merge_suggestion"]),
      ),
    ).toBe(true);
    expect(
      matchesQuillsEntityChange(
        ["quills", "ws1", "u1", "team", "listQuillsWorkItemLinks", null],
        "ws1",
        "u1",
        new Set(["work_item_link"]),
      ),
    ).toBe(true);
    expect(
      matchesQuillsEntityChange(
        ["quills", "ws1", "u1", "team", "getQuillsProjectStatusMap", null],
        "ws1",
        "u1",
        new Set(["project_status_map"]),
      ),
    ).toBe(true);
    expect(
      matchesQuillsEntityChange(
        ["quills", "ws1", "u1", "team", "listPosts", null],
        "ws1",
        "u1",
        new Set(["project_status_map"]),
      ),
    ).toBe(false);
    expect(
      matchesQuillsEntityChange(
        ["quills", "ws1", "u1", "help-center", "listArticles", null],
        "ws1",
        "u1",
        new Set(["article"]),
      ),
    ).toBe(true);
    expect(
      matchesQuillsEntityChange(
        ["quills", "ws1", "u1", "team", "listPosts", null],
        "ws1",
        "u1",
        new Set(["article"]),
      ),
    ).toBe(false);
  });

  it("scopes mailbox, share, and draft events without invalidating unrelated queries", () => {
    expect(
      matchesQuillsEntityChange(
        ["quills", "ws1", "u1", "team", "listMailboxes", null],
        "ws1",
        "u1",
        new Set(["email_mailbox"]),
      ),
    ).toBe(true);
    expect(
      matchesQuillsEntityChange(
        ["quills", "ws1", "u1", "team", "listPosts", null],
        "ws1",
        "u1",
        new Set(["email_mailbox"]),
      ),
    ).toBe(false);
    expect(
      matchesQuillsEntityChange(
        ["quills", "ws1", "u1", "team", "getConversationDraft", null],
        "ws1",
        "u1",
        new Set(["conversation_draft"]),
      ),
    ).toBe(true);
    expect(
      matchesShareRevocationEviction(
        ["quills", "ws1", "u1", "team", "getConversation", null],
        "ws1",
        "u1",
      ),
    ).toBe(true);
    expect(
      matchesShareRevocationEviction(
        ["quills", "ws1", "u1", "team", "listPosts", null],
        "ws1",
        "u1",
      ),
    ).toBe(false);
  });

  it.each(["getCsatReport", "listCsatResponses"])(
    "refreshes %s for new ratings in the same workspace only",
    (operation) => {
      const key = ["quills", "ws1", "u1", "team", operation, null];
      const entities = new Set(["conversation"]);
      expect(matchesQuillsEntityChange(key, "ws1", "u1", entities)).toBe(true);
      expect(matchesQuillsEntityChange(key, "ws2", "u1", entities)).toBe(false);
    },
  );
  it("scopes conversation events without invalidating unrelated feedback or settings queries", () => {
    const entities = new Set<string | null>(["conversation_message"]);
    expect(
      matchesQuillsEntityChange(
        ["quills", "ws1", "u1", "team", "listConversationMessages", null],
        "ws1",
        "u1",
        entities,
      ),
    ).toBe(true);
    expect(
      matchesQuillsEntityChange(
        ["quills", "ws1", "u1", "team", "getTeamCounts", null],
        "ws1",
        "u1",
        entities,
      ),
    ).toBe(true);
    expect(
      matchesQuillsEntityChange(
        ["quills", "ws1", "u1", "team", "listPosts", null],
        "ws1",
        "u1",
        entities,
      ),
    ).toBe(false);
    expect(
      matchesQuillsEntityChange(
        ["quills", "ws1", "u1", "team", "listPrincipals", null],
        "ws1",
        "u1",
        entities,
      ),
    ).toBe(false);
    expect(
      matchesQuillsEntityChange(
        ["quills", "ws2", "u1", "team", "listConversationMessages", null],
        "ws1",
        "u1",
        entities,
      ),
    ).toBe(false);
  });
});

it("evicts all overview pages and counts only in the revoked viewer scope", () => {
  expect(
    matchesShareRevocationEviction(
      ["quills", "workspace", "user", "team", "getConversationRouting"],
      "workspace",
      "user",
    ),
  ).toBe(false);
  for (const name of ["fetchAdminOverview", "getTeamCounts"]) {
    const key = [
      "quills",
      "workspace",
      "user",
      "team",
      name,
      { query: { announceOffset: "8" } },
    ];
    expect(matchesShareRevocationEviction(key, "workspace", "user")).toBe(true);
    expect(matchesShareRevocationEviction(key, "workspace", "other")).toBe(
      false,
    );
    expect(matchesShareRevocationEviction(key, "foreign", "user")).toBe(false);
    expect(
      matchesQuillsEntityChange(
        key,
        "workspace",
        "user",
        new Set(["conversation_message"]),
      ),
    ).toBe(true);
  }
});
