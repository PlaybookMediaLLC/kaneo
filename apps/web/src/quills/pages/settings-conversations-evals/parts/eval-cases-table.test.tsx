import { describe, expect, it } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { EvalCasesTable } from "./eval-cases-table";

describe("EvalCasesTable", () => {
  it("renders case categories, pass/fail badges, and failure reasons", () => {
    const view = renderComponent(
      <EvalCasesTable
        details={[
          {
            id: "grd-1",
            category: "grounding",
            passed: true,
          },
          {
            id: "tool-2",
            category: "tool_allowlist",
            passed: false,
            reason: "Blocked write tool was proposed",
          },
        ]}
      />,
    );
    expect(view.getByText("grd-1")).toBeInTheDocument();
    expect(view.getByText("Grounding")).toBeInTheDocument();
    expect(view.getByText("Passed")).toBeInTheDocument();
    expect(view.getByText("tool-2")).toBeInTheDocument();
    expect(view.getByText("Tool allowlist")).toBeInTheDocument();
    expect(view.getByText("Failed")).toBeInTheDocument();
    expect(
      view.getByText("Blocked write tool was proposed"),
    ).toBeInTheDocument();
  });
});
