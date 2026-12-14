import { describe, expect, it } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { PreviewDiffTable } from "./preview-diff-table";

describe("PreviewDiffTable", () => {
  it("renders before and after field changes with em-dash for null values", () => {
    const view = renderComponent(
      <PreviewDiffTable
        previewDiff={{
          targetType: "conversation",
          targetId: "conv-1",
          recordCount: 2,
          fields: [
            { field: "assignee", before: null, after: "alex" },
            { field: "priority", before: "low", after: "high" },
          ],
        }}
      />,
    );
    expect(view.getByText("Preview changes (2 records)")).toBeInTheDocument();
    expect(view.getByText("assignee")).toBeInTheDocument();
    expect(view.getByText("—")).toBeInTheDocument();
    expect(view.getByText("alex")).toBeInTheDocument();
  });

  it("renders nothing when fields list is empty", () => {
    const view = renderComponent(
      <PreviewDiffTable
        previewDiff={{
          targetType: "conversation",
          targetId: null,
          recordCount: 0,
          fields: [],
        }}
      />,
    );
    expect(view.queryByRole("table")).toBeNull();
  });
});
