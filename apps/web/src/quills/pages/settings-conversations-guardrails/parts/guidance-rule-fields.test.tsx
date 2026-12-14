import { fireEvent } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { z } from "zod";
import { renderComponent } from "../../../test/render";
import { PortalForm } from "../../../ui/portal-form";
import type { GuidanceRuleDraft } from "../guardrails.type";
import { GuidanceRuleFields } from "./guidance-rule-fields";

const draftSchema = z.object({
  name: z.string(),
  agent: z.enum(["agent", "copilot"]),
  appliesWhen: z.string(),
  instruction: z.string(),
  enabled: z.boolean(),
});

const defaultDraft: GuidanceRuleDraft = {
  name: "",
  agent: "agent",
  appliesWhen: "",
  instruction: "",
  enabled: true,
};

describe("GuidanceRuleFields", () => {
  it("renders all guidance rule inputs and updates draft values", () => {
    const view = renderComponent(
      <PortalForm
        schema={draftSchema}
        defaultValues={defaultDraft}
        submitKey="ai-studio.common.save"
        onSubmit={async () => undefined}
      >
        {(form) => <GuidanceRuleFields form={form} />}
      </PortalForm>,
    );

    const nameInput = view.getByLabelText("Rule name");
    fireEvent.change(nameInput, { target: { value: "Billing tone" } });
    expect(nameInput).toHaveValue("Billing tone");

    const whenInput = view.getByLabelText("Applies when (optional)");
    fireEvent.change(whenInput, { target: { value: "invoice question" } });
    expect(whenInput).toHaveValue("invoice question");

    const instructionInput = view.getByLabelText("Instruction");
    fireEvent.change(instructionInput, {
      target: { value: "Link billing settings." },
    });
    expect(instructionInput).toHaveValue("Link billing settings.");
  });
});
