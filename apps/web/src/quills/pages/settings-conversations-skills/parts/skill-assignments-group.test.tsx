import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import type { SkillFormValues } from "../skill.type";
import { SkillAssignmentsGroup } from "./skill-assignments-group";

const baseValues: SkillFormValues = {
  name: "Refunds",
  whenToUse: "Refund requests",
  instructions: "Check eligibility",
  assignments: { agent: false, copilot: true },
  allowedTools: [],
  enabled: true,
};

describe("SkillAssignmentsGroup", () => {
  it("toggles agent and copilot assignment switches", () => {
    const onChange = vi.fn();
    const view = renderComponent(
      <SkillAssignmentsGroup
        id="skill"
        values={baseValues}
        onChange={onChange}
      />,
    );

    const switches = view.getAllByRole("switch");
    expect(switches).toHaveLength(2);

    fireEvent.click(switches[0]!);
    expect(onChange).toHaveBeenCalledWith({
      ...baseValues,
      assignments: { agent: true, copilot: true },
    });

    fireEvent.click(switches[1]!);
    expect(onChange).toHaveBeenCalledWith({
      ...baseValues,
      assignments: { agent: false, copilot: false },
    });
  });
});
