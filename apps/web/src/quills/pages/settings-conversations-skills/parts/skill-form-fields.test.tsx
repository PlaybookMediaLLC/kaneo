import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import type { SkillFormValues } from "../skill.type";
import { SkillFormFields } from "./skill-form-fields";

const baseValues: SkillFormValues = {
  name: "",
  whenToUse: "",
  instructions: "",
  assignments: { agent: false, copilot: true },
  allowedTools: [],
  enabled: true,
};

describe("SkillFormFields", () => {
  it("updates name, whenToUse, instructions, and enabled state", () => {
    const onChange = vi.fn();
    const view = renderComponent(
      <SkillFormFields
        id="skill"
        values={baseValues}
        builtinTools={[]}
        connectorTools={[]}
        onChange={onChange}
      />,
    );

    fireEvent.change(view.getByLabelText("Skill name"), {
      target: { value: "Billing credits" },
    });
    expect(onChange).toHaveBeenCalledWith({
      ...baseValues,
      name: "Billing credits",
    });

    fireEvent.change(view.getByLabelText("When to use"), {
      target: { value: "Billing dispute" },
    });
    expect(onChange).toHaveBeenCalledWith({
      ...baseValues,
      whenToUse: "Billing dispute",
    });

    fireEvent.change(view.getByLabelText("Instructions"), {
      target: { value: "Review invoice" },
    });
    expect(onChange).toHaveBeenCalledWith({
      ...baseValues,
      instructions: "Review invoice",
    });
  });

  it("shows budget exceeded notice and field error alerts", () => {
    const view = renderComponent(
      <SkillFormFields
        id="skill"
        values={{ ...baseValues, instructions: "a".repeat(2005) }}
        errors={{ name: "Another skill already uses this name." }}
        builtinTools={[]}
        connectorTools={[]}
        onChange={vi.fn()}
      />,
    );

    expect(view.getByRole("alert")).toHaveTextContent(
      "Another skill already uses this name.",
    );
    expect(
      view.getByText(/only the first 2,000 characters are included/i),
    ).toBeInTheDocument();
  });
});
