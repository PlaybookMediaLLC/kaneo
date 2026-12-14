import { describe, expect, it } from "vite-plus/test";
import { z } from "zod";
import { renderComponent } from "../../../test/render";
import { PortalForm } from "../../../ui/portal-form";
import { BudgetCapsFields, type BudgetCapsDraft } from "./budget-caps-fields";

const schema = z.object({
  dailyCapUsd: z.string(),
  monthlyCapUsd: z.string(),
  monthlyTokenCap: z.string(),
  alertThresholdPercent: z.string(),
  degradeBehavior: z.enum(["pause", "draft_mode", "cheaper_model"]),
  cheaperModel: z.string(),
});

describe("BudgetCapsFields", () => {
  it("shows the fallback cheaper model field only when cheaper_model is selected", () => {
    const draft: BudgetCapsDraft = {
      dailyCapUsd: "10",
      monthlyCapUsd: "100",
      monthlyTokenCap: "10000",
      alertThresholdPercent: "80",
      degradeBehavior: "cheaper_model",
      cheaperModel: "gpt-4o-mini",
    };
    const view = renderComponent(
      <PortalForm<BudgetCapsDraft>
        schema={schema}
        defaultValues={draft}
        submitKey="ai-studio.common.save"
        onSubmit={async () => undefined}
      >
        {(form) => (
          <BudgetCapsFields id="test-caps" form={form} disabled={false} />
        )}
      </PortalForm>,
    );
    expect(view.getByLabelText("Daily spend cap (USD)")).toHaveValue(10);
    expect(view.getByLabelText("Fallback cheaper model")).toHaveValue(
      "gpt-4o-mini",
    );
  });

  it("hides the fallback cheaper model field when pause is selected", () => {
    const draft: BudgetCapsDraft = {
      dailyCapUsd: "",
      monthlyCapUsd: "",
      monthlyTokenCap: "",
      alertThresholdPercent: "80",
      degradeBehavior: "pause",
      cheaperModel: "",
    };
    const view = renderComponent(
      <PortalForm<BudgetCapsDraft>
        schema={schema}
        defaultValues={draft}
        submitKey="ai-studio.common.save"
        onSubmit={async () => undefined}
      >
        {(form) => (
          <BudgetCapsFields id="test-caps" form={form} disabled={true} />
        )}
      </PortalForm>,
    );
    expect(view.getByLabelText("Daily spend cap (USD)")).toBeDisabled();
    expect(view.queryByLabelText("Fallback cheaper model")).toBeNull();
  });
});
