import { fireEvent, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { createAssistantDeclineTopicFixture } from "../../../api/team/create-assistant-decline-topic.fixture";
import { listAssistantDeclineTopicsFixture } from "../../../api/team/list-assistant-decline-topics.fixture";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { mockApi } from "../../../test/mock-api";
import { renderComponent } from "../../../test/render";
import { DeclineTopicsSection } from "./decline-topics-section";

function renderSection() {
  return renderComponent(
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
      <DeclineTopicsSection workspaceId="workspace_test_1" />
    </TeamRuntimeProvider>,
  );
}

describe("DeclineTopicsSection", () => {
  it("renders the empty state and creates a new decline topic via the dialog", async () => {
    const api = mockApi();
    const created = createAssistantDeclineTopicFixture.ok({
      id: "topic_2",
      slug: "legal",
      label: "Legal claims",
      policy: "quote_only",
      examples: ["lawsuit"],
      enabled: true,
    });
    api.reply(listAssistantDeclineTopicsFixture.ok({ items: [] }));
    api.reply(created);
    api.reply(listAssistantDeclineTopicsFixture.ok({ items: [created] }));

    const view = renderSection();
    expect(await view.findByText("No decline topics")).toBeVisible();

    fireEvent.click(view.getByRole("button", { name: "New topic" }));
    const dialog = await view.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Topic slug"), {
      target: { value: "legal" },
    });
    fireEvent.change(within(dialog).getByLabelText("Display name"), {
      target: { value: "Legal claims" },
    });
    fireEvent.change(within(dialog).getByLabelText("Example trigger phrases"), {
      target: { value: "lawsuit" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(api.calls("createQuillsAssistantDeclineTopic")).toHaveLength(1),
    );
    expect(await view.findByText("Legal claims")).toBeVisible();
  });
});
