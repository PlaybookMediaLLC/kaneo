import { describe, expect, it } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { OperatorDiffTable } from "./operator-diff-table";

describe("OperatorDiffTable", () => {
  it("renders changed and unchanged field entries", () => {
    const view = renderComponent(
      <OperatorDiffTable
        diff={{
          hasChanges: true,
          changedFields: ["title"],
          entries: [
            {
              field: "title",
              before: "Old title",
              after: "New title",
              changed: true,
            },
            {
              field: "published",
              before: true,
              after: true,
              changed: false,
            },
          ],
        }}
      />,
    );

    expect(
      view.getByText("Proposed field changes (1 changed)"),
    ).toBeInTheDocument();
    expect(view.getByText("- Old title")).toBeInTheDocument();
    expect(view.getByText("+ New title")).toBeInTheDocument();
    expect(view.getByText("(unchanged)")).toBeInTheDocument();
  });
});
