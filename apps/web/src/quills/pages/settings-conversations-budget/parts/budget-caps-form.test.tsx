import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { describeFormContract } from "../../../test/contracts";
import { renderComponent } from "../../../test/render";
import { BudgetCapsForm, type BudgetCapsValues } from "./budget-caps-form";

const config = {
  dailyCapUsd: 10,
  monthlyCapUsd: 200,
  monthlyTokenCap: 100000,
  alertThresholdPercent: 80,
  degradeBehavior: "cheaper_model" as const,
  cheaperModel: "gpt-4o-mini",
};

describe("BudgetCapsForm", () => {
  describeFormContract<BudgetCapsValues>({
    render: (onSubmit) =>
      renderComponent(
        <BudgetCapsForm config={config} canManage={true} onSave={onSubmit} />,
      ),
    fieldName: "Fallback cheaper model",
    issuePath: "cheaperModel",
    submitName: "Save",
    validValue: "gpt-4.1-mini",
    expectedValues: {
      dailyCapUsd: 10,
      monthlyCapUsd: 200,
      monthlyTokenCap: 100000,
      alertThresholdPercent: 80,
      degradeBehavior: "cheaper_model",
      cheaperModel: "gpt-4.1-mini",
    },
    invalidValue: "m".repeat(121),
  });

  it("blocks invalid alert threshold values outside 10-100", async () => {
    const onSave = vi.fn(async () => undefined);
    const view = renderComponent(
      <BudgetCapsForm config={config} canManage={true} onSave={onSave} />,
    );
    fireEvent.change(view.getByLabelText("Alert threshold (%)"), {
      target: { value: "5" },
    });
    fireEvent.click(view.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(view.getByRole("alert")).toBeInTheDocument());
    expect(onSave).not.toHaveBeenCalled();
  });
});
