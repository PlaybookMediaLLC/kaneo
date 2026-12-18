import { act, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vite-plus/test";
import { createAssistantDeclineTopicFixture } from "../../api/team/create-assistant-decline-topic.fixture";
import { deleteAssistantDeclineTopicFixture } from "../../api/team/delete-assistant-decline-topic.fixture";
import { listAssistantDeclineTopicsFixture } from "../../api/team/list-assistant-decline-topics.fixture";
import { updateAssistantDeclineTopicFixture } from "../../api/team/update-assistant-decline-topic.fixture";
import { TeamRuntimeProvider } from "../../team/runtime";
import { mockApi } from "../../test/mock-api";
import { renderQuillsHook } from "../../test/render";
import { useDeclineTopicsState } from "./use-decline-topics-state";

const wrapper = ({ children }: { children: ReactNode }) => (
  <TeamRuntimeProvider
    value={{
      workspaceId: "workspace_test_1",
      viewer: { kind: "user", id: "user_test_1" },
      permissions: {
        read: true,
        create: true,
        update: true,
        delete: true,
        manageSettings: true,
        viewRevenue: true,
      },
    }}
  >
    {children}
  </TeamRuntimeProvider>
);

const existingTopic = createAssistantDeclineTopicFixture.ok({
  id: "topic_1",
  slug: "refunds",
  label: "Refunds",
  policy: "quote_only",
  examples: ["refund"],
  enabled: true,
});

describe("useDeclineTopicsState", () => {
  it("creates, edits, toggles, and deletes decline topics", async () => {
    const api = mockApi();
    api.reply(listAssistantDeclineTopicsFixture.ok({ items: [existingTopic] }));
    api.reply(createAssistantDeclineTopicFixture.ok({ slug: "legal" }));
    api.reply(listAssistantDeclineTopicsFixture.ok({ items: [existingTopic] }));
    api.reply(updateAssistantDeclineTopicFixture.ok({ enabled: false }));
    api.reply(listAssistantDeclineTopicsFixture.ok({ items: [existingTopic] }));
    api.reply(deleteAssistantDeclineTopicFixture.ok({ id: "topic_1" }));
    api.reply(listAssistantDeclineTopicsFixture.ok({ items: [] }));

    const view = renderQuillsHook(
      () => useDeclineTopicsState("workspace_test_1"),
      { wrapper },
    );

    await waitFor(() =>
      expect(view.result.current.topicsQuery.isSuccess).toBe(true),
    );
    expect(view.result.current.canManage).toBe(true);

    act(() => view.result.current.openEditor(null));
    expect(view.result.current.dialogOpen).toBe(true);

    await act(async () => {
      const problem = await view.result.current.handleSave({
        slug: "legal",
        label: "Legal",
        policy: "always_handoff",
        examples: ["lawsuit"],
        enabled: true,
      });
      expect(problem).toBeUndefined();
    });
    expect(view.result.current.dialogOpen).toBe(false);
    expect(api.calls("createQuillsAssistantDeclineTopic")).toHaveLength(1);

    act(() => view.result.current.toggleTopic(existingTopic, false));
    await waitFor(() =>
      expect(api.calls("updateQuillsAssistantDeclineTopic")).toHaveLength(1),
    );

    act(() => view.result.current.setToDelete(existingTopic));
    await act(async () => {
      await view.result.current.handleDelete();
    });
    expect(api.calls("deleteQuillsAssistantDeclineTopic")).toHaveLength(1);
    expect(view.result.current.toDelete).toBeNull();
  });

  it("maps slug conflicts to a field-level validation problem", async () => {
    const api = mockApi();
    api.reply(listAssistantDeclineTopicsFixture.ok());
    api.reply({ message: "Duplicate slug" }, 409);

    const view = renderQuillsHook(
      () => useDeclineTopicsState("workspace_test_1"),
      { wrapper },
    );

    await waitFor(() =>
      expect(view.result.current.topicsQuery.isSuccess).toBe(true),
    );

    let result: unknown;
    await act(async () => {
      result = await view.result.current.handleSave({
        slug: "refunds",
        label: "Refunds",
        policy: "quote_only",
        examples: [],
        enabled: true,
      });
    });
    expect(result).toEqual({
      kind: "invalid",
      issues: [
        {
          path: "slug",
          message: "A decline topic with this slug already exists.",
        },
      ],
    });
  });
});
