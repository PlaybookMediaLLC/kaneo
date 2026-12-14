import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { createAssistantDeclineTopicFixture } from "../../../api/team/create-assistant-decline-topic.fixture";
import { renderComponent } from "../../../test/render";
import { DeclineTopicRow } from "./decline-topic-row";

const topic = createAssistantDeclineTopicFixture.ok({
  id: "topic_1",
  slug: "refunds",
  label: "Refunds",
  policy: "always_handoff",
  examples: ["refund", "chargeback"],
  enabled: true,
  isDefault: true,
});

describe("DeclineTopicRow", () => {
  it("renders topic badges, examples, and toggles enabled state", () => {
    const onToggle = vi.fn();
    const view = renderComponent(
      <DeclineTopicRow
        topic={topic}
        canManage
        updating={false}
        onToggle={onToggle}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(view.getByText("Refunds")).toBeVisible();
    expect(view.getByText("refunds · refund, chargeback")).toBeVisible();
    expect(view.getByText("Always hand off to teammate")).toBeVisible();
    expect(view.getByText("Default")).toBeVisible();

    fireEvent.click(view.getByRole("switch", { name: "Refunds" }));
    expect(onToggle).toHaveBeenCalledWith(topic, false);
  });

  it("hides row actions when viewer cannot manage settings", () => {
    const view = renderComponent(
      <DeclineTopicRow
        topic={topic}
        canManage={false}
        updating={false}
        onToggle={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(view.queryByRole("button", { name: "Actions" })).toBeNull();
  });
});
