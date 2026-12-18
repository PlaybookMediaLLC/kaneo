import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { createGuidanceRuleFixture } from "../../../api/team/create-guidance-rule.fixture";
import { describeFormContract } from "../../../test/contracts";
import { renderComponent } from "../../../test/render";
import type { GuidanceRuleFormValues } from "../guardrails.type";
import { GuidanceRuleForm } from "./guidance-rule-form";

const existingRule = createGuidanceRuleFixture.ok({
  id: "rule_1",
  name: "Billing tone",
  agent: "agent",
  appliesWhen: "invoice question",
  instruction: "Link billing settings.",
  enabled: true,
  priority: 0,
});

describe("GuidanceRuleForm", () => {
  describeFormContract<GuidanceRuleFormValues>({
    render: (onSubmit) =>
      renderComponent(
        <GuidanceRuleForm
          rule={existingRule}
          onCancel={vi.fn()}
          onSubmit={onSubmit}
        />,
      ),
    fieldName: "Rule name",
    issuePath: "name",
    submitName: "Save",
    validValue: "Updated tone",
    expectedValues: {
      name: "Updated tone",
      agent: "agent",
      appliesWhen: "invoice question",
      instruction: "Link billing settings.",
      enabled: true,
    },
    invalidValue: "",
  });

  it("submits null appliesWhen when left blank and calls cancel", async () => {
    const onSubmit = vi.fn(async () => undefined);
    const onCancel = vi.fn();
    const view = renderComponent(
      <GuidanceRuleForm rule={null} onCancel={onCancel} onSubmit={onSubmit} />,
    );

    fireEvent.change(view.getByLabelText("Rule name"), {
      target: { value: "Always concise" },
    });
    fireEvent.change(view.getByLabelText("Instruction"), {
      target: { value: "Keep answers under three sentences." },
    });
    fireEvent.click(view.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        name: "Always concise",
        agent: "agent",
        appliesWhen: null,
        instruction: "Keep answers under three sentences.",
        enabled: true,
      }),
    );

    fireEvent.click(view.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
