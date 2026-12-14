import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { createAssistantDeclineTopicFixture } from "../../../api/team/create-assistant-decline-topic.fixture";
import { renderComponent } from "../../../test/render";
import { DeclineTopicDialog } from "./decline-topic-dialog";

describe("DeclineTopicDialog", () => {
  it("renders the create dialog and closes when Cancel is clicked", async () => {
    const onOpenChange = vi.fn();
    const view = renderComponent(
      <DeclineTopicDialog
        open
        topic={null}
        onOpenChange={onOpenChange}
        onSubmit={vi.fn(async () => undefined)}
      />,
    );

    expect(await view.findByText("Create decline topic")).toBeVisible();
    fireEvent.click(view.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  it("renders the edit title when editing an existing topic", async () => {
    const topic = createAssistantDeclineTopicFixture.ok({
      slug: "refunds",
      label: "Refunds",
    });
    const view = renderComponent(
      <DeclineTopicDialog
        open
        topic={topic}
        onOpenChange={vi.fn()}
        onSubmit={vi.fn(async () => undefined)}
      />,
    );

    expect(await view.findByText("Edit decline topic")).toBeVisible();
    expect(view.getByLabelText("Display name")).toHaveValue("Refunds");
  });
});
