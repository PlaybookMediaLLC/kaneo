import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { StatusTemplatesCard } from "./status-templates-card";

describe("StatusTemplatesCard", () => {
  it("creates an incident template", () => {
    const onCreate = vi.fn().mockResolvedValue(undefined);
    const view = renderComponent(
      <StatusTemplatesCard
        templates={[]}
        busy={false}
        onCreate={onCreate}
        onDelete={vi.fn().mockResolvedValue(undefined)}
      />,
    );
    fireEvent.change(view.getByPlaceholderText(/Template name/i), {
      target: { value: "DB outage" },
    });
    fireEvent.change(view.getByPlaceholderText(/Suggested title/i), {
      target: { value: "Database degraded" },
    });
    fireEvent.change(view.getByPlaceholderText(/Suggested message/i), {
      target: { value: "Investigating database latency." },
    });
    fireEvent.click(view.getByRole("button", { name: /Add/i }));
    expect(onCreate).toHaveBeenCalledWith(
      expect.objectContaining({ name: "DB outage" }),
    );
  });
});
