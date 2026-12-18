import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { QaScorecardDialog } from "./qa-scorecard-dialog";

describe("QaScorecardDialog", () => {
  it("submits normalized scorecard values via PortalForm", async () => {
    const onSubmit = vi.fn(async () => undefined);
    const view = renderComponent(
      <QaScorecardDialog
        open
        scorecard={null}
        onOpenChange={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.change(view.getByLabelText("Name"), {
      target: { value: "Refunds Quality" },
    });
    fireEvent.change(view.getByLabelText("Criterion name"), {
      target: { value: "Policy accuracy" },
    });
    fireEvent.click(view.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Refunds Quality",
          criteria: [
            expect.objectContaining({
              id: "policy_accuracy",
              name: "Policy accuracy",
            }),
          ],
        }),
      ),
    );
  });

  it("blocks submission when required name is blank", async () => {
    const onSubmit = vi.fn(async () => undefined);
    const view = renderComponent(
      <QaScorecardDialog
        open
        scorecard={null}
        onOpenChange={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.click(view.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(view.getAllByRole("alert").length).toBeGreaterThan(0),
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("displays inline criterion error when scorecard name is filled but criterion name is blank", async () => {
    const onSubmit = vi.fn(async () => undefined);
    const view = renderComponent(
      <QaScorecardDialog
        open
        scorecard={null}
        onOpenChange={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.change(view.getByLabelText("Name"), {
      target: { value: "Support Quality" },
    });
    fireEvent.click(view.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(
        view.getByText(
          "Enter a name for every rubric criterion before saving.",
        ),
      ).toBeInTheDocument(),
    );
    expect(view.getByLabelText("Criterion name")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
