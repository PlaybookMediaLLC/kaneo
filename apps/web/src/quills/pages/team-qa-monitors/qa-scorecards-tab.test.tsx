import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { QaScorecardsTab } from "./qa-scorecards-tab";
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

describe("QaScorecardsTab", () => {
  it("renders empty state when no scorecards exist", () => {
    const view = renderComponent(
      <QaScorecardsTab
        scorecards={[]}
        loading={false}
        problem={null}
        canManageSettings
        togglingId={null}
        deletingId={null}
        onRetry={vi.fn()}
        onCreate={vi.fn()}
        onEdit={vi.fn()}
        onToggleEnabled={vi.fn()}
        onDelete={vi.fn(async () => undefined)}
      />,
    );
    expect(view.getByRole("status")).toHaveTextContent("No QA scorecards yet");
  });

  it("supports creating, editing, toggling, and deleting a scorecard", async () => {
    const onCreate = vi.fn();
    const onEdit = vi.fn();
    const onToggleEnabled = vi.fn();
    const onDelete = vi.fn(async () => undefined);

    const view = renderComponent(
      <QaScorecardsTab
        scorecards={[scorecard]}
        loading={false}
        problem={null}
        canManageSettings
        togglingId={null}
        deletingId={null}
        onRetry={vi.fn()}
        onCreate={onCreate}
        onEdit={onEdit}
        onToggleEnabled={onToggleEnabled}
        onDelete={onDelete}
      />,
    );

    fireEvent.click(view.getByRole("button", { name: "Create scorecard" }));
    expect(onCreate).toHaveBeenCalledTimes(1);

    fireEvent.click(view.getByRole("button", { name: "Edit" }));
    expect(onEdit).toHaveBeenCalledWith(scorecard);

    fireEvent.click(
      view.getByRole("switch", { name: "Enable Billing Quality" }),
    );
    expect(onToggleEnabled).toHaveBeenCalledWith(scorecard, false);

    fireEvent.click(
      view.getByRole("button", { name: "Delete Billing Quality" }),
    );
    fireEvent.click(
      await view.findByRole("button", { name: "Delete scorecard" }),
    );
    await waitFor(() => expect(onDelete).toHaveBeenCalledWith("sc_1"));
  });
});
