import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { initialScorecardDraft } from "./qa-scorecard-helpers";
import { QaScorecardMetaFields } from "./qa-scorecard-meta-fields";

describe("QaScorecardMetaFields", () => {
  it("updates name, channel selection, and auto-grade toggle", () => {
    const onChange = vi.fn();
    const draft = initialScorecardDraft(null);
    const view = renderComponent(
      <QaScorecardMetaFields id="sc" draft={draft} onChange={onChange} />,
    );

    fireEvent.change(view.getByLabelText("Name"), {
      target: { value: "Support QA" },
    });
    expect(onChange).toHaveBeenCalledWith({ name: "Support QA" });

    fireEvent.click(view.getByRole("checkbox", { name: "Email" }));
    expect(onChange).toHaveBeenCalledWith({ channels: ["email"] });

    fireEvent.click(
      view.getByRole("switch", { name: "Auto-grade conversations" }),
    );
    expect(onChange).toHaveBeenCalledWith({ autoGrade: false });
  });
});
