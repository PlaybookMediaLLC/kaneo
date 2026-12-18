import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { StatusTemplatesList } from "./status-templates-list";

describe("StatusTemplatesList", () => {
  it("shows empty notice when no templates exist", () => {
    const view = renderComponent(
      <StatusTemplatesList templates={[]} onDelete={vi.fn()} />,
    );
    expect(view.getByText(/No incident templates yet\./i)).toBeInTheDocument();
  });

  it("renders templates and calls delete handler", () => {
    const onDelete = vi.fn(async () => undefined);
    const view = renderComponent(
      <StatusTemplatesList
        templates={[
          {
            id: "tpl_1",
            name: "DB failover",
            title: "Database maintenance",
            body: "Scheduled failover",
            impact: "maintenance",
            componentIds: [],
            usageCount: 0,
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
          },
        ]}
        onDelete={onDelete}
      />,
    );
    expect(view.getByText("DB failover")).toBeInTheDocument();
    fireEvent.click(view.getByRole("button", { name: /Delete/i }));
    expect(onDelete).toHaveBeenCalledWith("tpl_1");
  });
});
