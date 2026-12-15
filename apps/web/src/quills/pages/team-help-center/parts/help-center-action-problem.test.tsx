import { describe, expect, it } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { HelpCenterActionProblem } from "./help-center-action-problem";

describe("HelpCenterActionProblem", () => {
  it("renders nothing when there is no problem", () => {
    const view = renderComponent(<HelpCenterActionProblem problem={null} />);
    expect(view.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("surfaces conflict messages", () => {
    const conflict = renderComponent(
      <HelpCenterActionProblem
        problem={{
          kind: "conflict",
          issues: [{ path: "", message: "Restore the parent category first" }],
        }}
      />,
    );
    expect(conflict.getByRole("alert")).toHaveTextContent(
      "Restore the parent category first",
    );
  });

  it("surfaces 403 noAccess alerts", () => {
    const denied = renderComponent(
      <HelpCenterActionProblem problem={{ kind: "noAccess" }} />,
    );
    expect(denied.getByRole("alert")).toBeInTheDocument();
  });
});
