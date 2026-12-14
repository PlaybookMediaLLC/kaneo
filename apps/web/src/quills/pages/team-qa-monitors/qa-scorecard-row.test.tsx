import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { QaScorecardRow } from "./qa-scorecard-row";
import type { QaScorecardItem } from "./qa-types";

const scorecard: QaScorecardItem = {
  id: "sc_1",
  name: "Billing Quality",
  description: "Evaluates refund compliance",
  channels: ["email"],
  passThreshold: 80,
  autoGrade: true,
  enabled: true,
  createdByPrincipalId: null,
  criteria: [
    {
      id: "accuracy",
      name: "Accuracy",
      description: "",
      weight: 50,
      passThreshold: 80,
    },
  ],
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("QaScorecardRow", () => {
  it("supports toggling, editing, and requesting deletion", () => {
    const onEdit = vi.fn();
    const onToggleEnabled = vi.fn();
    const onRequestDelete = vi.fn();

    const view = renderComponent(
      <QaScorecardRow
        scorecard={scorecard}
        canManageSettings
        toggling={false}
        onEdit={onEdit}
        onToggleEnabled={onToggleEnabled}
        onRequestDelete={onRequestDelete}
      />,
    );

    fireEvent.click(
      view.getByRole("switch", { name: "Enable Billing Quality" }),
    );
    expect(onToggleEnabled).toHaveBeenCalledWith(scorecard, false);

    fireEvent.click(view.getByRole("button", { name: "Edit" }));
    expect(onEdit).toHaveBeenCalledWith(scorecard);

    fireEvent.click(
      view.getByRole("button", { name: "Delete Billing Quality" }),
    );
    expect(onRequestDelete).toHaveBeenCalledWith(scorecard);
  });

  it("renders translated GitHub channel badge", () => {
    const view = renderComponent(
      <QaScorecardRow
        scorecard={{ ...scorecard, channels: ["github"] }}
        canManageSettings
        toggling={false}
        onEdit={vi.fn()}
        onToggleEnabled={vi.fn()}
        onRequestDelete={vi.fn()}
      />,
    );

    expect(view.getByText("GitHub")).toBeInTheDocument();
  });
});
