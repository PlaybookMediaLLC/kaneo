import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { createAssistantDeclineTopicFixture } from "../../../api/team/create-assistant-decline-topic.fixture";
import { describeFormContract } from "../../../test/contracts";
import { renderComponent } from "../../../test/render";
import type { DeclineTopicFormValues } from "../guardrails.type";
import { DeclineTopicForm } from "./decline-topic-form";

const existingTopic = createAssistantDeclineTopicFixture.ok({
  id: "topic_1",
  slug: "refunds",
  label: "Refunds",
  policy: "quote_only",
  examples: ["refund", "money back"],
  enabled: true,
});

describe("DeclineTopicForm", () => {
  describeFormContract<DeclineTopicFormValues>({
    render: (onSubmit) =>
      renderComponent(
        <DeclineTopicForm
          topic={existingTopic}
          onCancel={vi.fn()}
          onSubmit={onSubmit}
        />,
      ),
    fieldName: "Display name",
    issuePath: "label",
    submitName: "Save",
    validValue: "Billing refunds",
    expectedValues: {
      slug: "refunds",
      label: "Billing refunds",
      policy: "quote_only",
      examples: ["refund", "money back"],
      enabled: true,
    },
    invalidValue: "a",
  });

  it("creates a new topic with parsed examples and invokes cancel", async () => {
    const onSubmit = vi.fn(async () => undefined);
    const onCancel = vi.fn();
    const view = renderComponent(
      <DeclineTopicForm topic={null} onCancel={onCancel} onSubmit={onSubmit} />,
    );

    fireEvent.change(view.getByLabelText("Topic slug"), {
      target: { value: "Data_Deletion" },
    });
    fireEvent.change(view.getByLabelText("Display name"), {
      target: { value: "Data deletion" },
    });
    fireEvent.change(view.getByLabelText("Example trigger phrases"), {
      target: { value: "delete my account\nerase my data" },
    });
    fireEvent.click(view.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        slug: "data_deletion",
        label: "Data deletion",
        policy: "quote_only",
        examples: ["delete my account", "erase my data"],
        enabled: true,
      }),
    );

    fireEvent.click(view.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("blocks submission when any trigger phrase is shorter than 3 characters", async () => {
    const onSubmit = vi.fn(async () => undefined);
    const view = renderComponent(
      <DeclineTopicForm topic={null} onCancel={vi.fn()} onSubmit={onSubmit} />,
    );

    fireEvent.change(view.getByLabelText("Topic slug"), {
      target: { value: "legal_terms" },
    });
    fireEvent.change(view.getByLabelText("Display name"), {
      target: { value: "Legal terms" },
    });
    fireEvent.change(view.getByLabelText("Example trigger phrases"), {
      target: { value: "contract\nla" },
    });
    fireEvent.click(view.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(
        view.getByText("Each trigger phrase must be at least 3 characters."),
      ).toBeInTheDocument(),
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
